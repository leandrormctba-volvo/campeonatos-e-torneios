/* Gerador de PDF pequeno: texto, linhas, caixas e a marca. Tudo acontece no aparelho, nada é enviado.
   Medidas em milímetros, a partir do canto de cima à esquerda de uma folha A4 em pé. */
(function (g) {
  'use strict';
  const K = 72 / 25.4, LARG = 210, ALT = 297;
  /* largura de cada letra da Helvetica (normal e negrito), do espaço ao til */
  const N = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
  const B = [278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584];
  const EXTRA = { 'º': 365, 'ª': 370, '–': 556, '—': 1000, '…': 1000, '’': 222, '‘': 222, '“': 333, '”': 333, '•': 350 };
  const CP = { '–': 150, '—': 151, '‘': 145, '’': 146, '“': 147, '”': 148, '•': 149, '…': 133, '€': 128 };
  const letra = (c, t) => { const n = c.charCodeAt(0); if (n > 31 && n < 127) return t[n - 32]; if (EXTRA[c]) return EXTRA[c]; const b = c.normalize('NFD').charCodeAt(0); return b > 31 && b < 127 ? t[b - 32] : 556; };
  const limpo = s => String(s === null || s === undefined ? '' : s).normalize('NFC').replace(/[\x00-\x1f]/g, ' ');
  const cod = s => Array.from(limpo(s), c => { const n = CP[c] || c.codePointAt(0); return n > 255 ? '?' : '()\\'.includes(c) ? '\\' + c : String.fromCharCode(n); }).join('');
  const rgb = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ');
  const f = n => (Math.round(n * 1000) / 1000).toString();

  class Pdf {
    constructor() { this.paginas = []; this.imagens = {}; this.nova(); }
    nova() { this.c = []; this.paginas.push(this.c); return this; }
    largura(s, t, b) { let w = 0; for (const c of limpo(s)) w += letra(c, b ? B : N); return w * t / 1000 / K; }
    cortar(s, t, b, max) { s = limpo(s); if (this.largura(s, t, b) <= max) return s; while (s && this.largura(s + '…', t, b) > max) s = s.slice(0, -1); return s.trimEnd() + '…'; }
    quebrar(s, t, b, max) {
      const out = []; let l = '';
      limpo(s).split(' ').forEach(p => { const x = l ? l + ' ' + p : p; if (!l || this.largura(x, t, b) <= max) l = x; else { out.push(l); l = p; } });
      out.push(l); return out.map(x => this.cortar(x, t, b, max));
    }
    texto(s, x, y, o) {
      o = o || {}; const t = o.t || 9; if (o.max) s = this.cortar(s, t, o.b, o.max);
      const w = o.al ? this.largura(s, t, o.b) : 0; x -= o.al === 'c' ? w / 2 : o.al === 'd' ? w : 0;
      this.c.push(`BT /${o.b ? 'F2' : 'F1'} ${t} Tf ${rgb(o.cor || '#0b1a1e')} rg ${f(x * K)} ${f((ALT - y) * K)} Td (${cod(s)}) Tj ET`); return this;
    }
    linha(x1, y1, x2, y2, o) { o = o || {}; this.c.push(`${rgb(o.cor || '#0b1a1e')} RG ${f((o.e || .2) * K)} w ${f(x1 * K)} ${f((ALT - y1) * K)} m ${f(x2 * K)} ${f((ALT - y2) * K)} l S`); return this; }
    caixa(x, y, w, h, o) {
      o = o || {}; const b = o.borda !== false;
      this.c.push(`${o.fundo ? rgb(o.fundo) + ' rg ' : ''}${b ? `${rgb(o.cor || '#0b1a1e')} RG ${f((o.e || .2) * K)} w ` : ''}${f(x * K)} ${f((ALT - y - h) * K)} ${f(w * K)} ${f(h * K)} re ${o.fundo && b ? 'B' : o.fundo ? 'f' : 'S'}`); return this;
    }
    imagem(nome, x, y, w, h) { if (this.imagens[nome]) this.c.push(`q ${f(w * K)} 0 0 ${f(h * K)} ${f(x * K)} ${f((ALT - y - h) * K)} cm /${nome} Do Q`); return this; }
    /* guarda uma figura do site, sobre fundo branco */
    async carregar(nome, url) {
      try {
        const i = new Image(); i.src = url; await i.decode();
        const k = document.createElement('canvas'); k.width = i.naturalWidth; k.height = i.naturalHeight;
        const c = k.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, k.width, k.height); c.drawImage(i, 0, 0);
        const d = atob(k.toDataURL('image/jpeg', .92).split(',')[1]);
        this.imagens[nome] = { w: k.width, h: k.height, d: Uint8Array.from(d, z => z.charCodeAt(0)) };
      } catch (e) { /* sem a marca, o documento sai do mesmo jeito */ }
      return this;
    }
    async bytes(titulo) {
      const lat = s => Uint8Array.from(s, c => c.charCodeAt(0)), obj = [null], add = (cab, dados) => { obj.push([cab, dados]); return obj.length - 1; };
      const cat = add(), pgs = add(), f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'), f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
      const figs = Object.entries(this.imagens).map(([n, i]) => `/${n} ${add(`<< /Type /XObject /Subtype /Image /Width ${i.w} /Height ${i.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${i.d.length} >>`, i.d)} 0 R`).join(' ');
      const ids = [];
      for (const p of this.paginas) {
        let d = lat(p.join('\n')), fl = '';
        if (g.CompressionStream) { d = new Uint8Array(await new Response(new Blob([d]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()); fl = ' /Filter /FlateDecode'; }
        const c = add(`<< /Length ${d.length}${fl} >>`, d);
        ids.push(add(`<< /Type /Page /Parent ${pgs} 0 R /MediaBox [0 0 ${f(LARG * K)} ${f(ALT * K)}] /Contents ${c} 0 R /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> /XObject << ${figs} >> >> >>`));
      }
      obj[cat] = [`<< /Type /Catalog /Pages ${pgs} 0 R >>`]; obj[pgs] = [`<< /Type /Pages /Count ${ids.length} /Kids [${ids.map(i => i + ' 0 R').join(' ')}] >>`];
      const info = add(`<< /Title (${cod(titulo || '')}) >>`), partes = [lat('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n')], pos = []; let n = partes[0].length;
      const poe = x => { partes.push(x); n += x.length; };
      for (let i = 1; i < obj.length; i++) { pos[i] = n; poe(lat(`${i} 0 obj\n${obj[i][0]}\n`)); if (obj[i][1]) { poe(lat('stream\n')); poe(obj[i][1]); poe(lat('\nendstream\n')); } poe(lat('endobj\n')); }
      const x = n; poe(lat(`xref\n0 ${obj.length}\n0000000000 65535 f \n${pos.slice(1).map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${obj.length} /Root ${cat} 0 R /Info ${info} 0 R >>\nstartxref\n${x}\n%%EOF`));
      const tudo = new Uint8Array(n); let k = 0; partes.forEach(p => { tudo.set(p, k); k += p.length; }); return tudo;
    }
  }
  Pdf.LARG = LARG; Pdf.ALT = ALT;
  /* entrega um arquivo para a pessoa salvar */
  Pdf.baixar = (dados, nome, tipo) => { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([dados], { type: tipo })); a.href = u; a.download = nome; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); };
  g.Pdf = Pdf;
})(window);
