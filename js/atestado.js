/* Atestado médico: leitura do arquivo no próprio aparelho, validade de 1 ano e as telas.
   O texto lido nunca é guardado nem enviado: sai daqui só a data, a aptidão e se o nome confere.
   A leitura é uma ajuda; quem confirma é um administrador. */
(function (g) {
  'use strict';
  const DB = g.DB, { h, cru, pl, campo, vazio } = g.T, norm = DB.norm;
  const fdata = d => { const t = g.T.fdata(d); return !t || / \d{4}$/.test(t) ? t : `${t} ${d.slice(0, 4)}`; }; // em validade, o ano aparece sempre
  const MESES = 12, AVISO = 30; // validade em meses; dias antes de vencer em que o aviso aparece

  /* ================= entender o texto ================= */
  const NOMES_MES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  function dist(a, b) {
    let l = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(l[j] + 1, n[j - 1] + 1, l[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); l = n; }
    return l[b.length];
  }
  function mesDe(p) {
    p = p.replace(/rn/g, 'm');
    let k = NOMES_MES.indexOf(p); if (k >= 0) return k + 1;
    if (p.length === 3) { k = NOMES_MES.findIndex(m => m.startsWith(p)); return k + 1; }
    k = NOMES_MES.findIndex(m => m.length > 4 && p.length > 4 && dist(p, m) <= (m.length > 6 ? 2 : 1)); return k + 1; // letra trocada na leitura
  }
  function montaData(a, m, d) {
    a = +a; m = +m; d = +d; if (a < 100) a += 2000;
    const x = new Date(a, m - 1, d); if (a < 1900 || a > 2100 || x.getMonth() !== m - 1 || x.getDate() !== d) return '';
    return `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }
  /* todas as datas do texto, com o quanto cada uma parece ser a de emissão */
  function datas(t, nasc, hoje) {
    const l = [], poe = (d, i, bonus) => {
      const a = t.slice(Math.max(0, i - 45), i);
      if (!d || d > hoje || d < '2000-01-01' || d === nasc) return;
      if (/(nasc\w*|\bd\.?\s?n\.?)\W{0,6}(em\W*)?(\d\S*\W*)?$/.test(a) || /(valid\w*|venc\w*)[^\d]{0,20}$/.test(a)) return;
      let n = bonus;
      if (/(emissao|emitid[oa]|expedid[oa]|assinad[oa]|\bdata)\b[^\d]{0,22}$/.test(a)) n += 3;
      if (/[a-z]{3,}\s*(?:[\/-]\s*[a-z]{2})?\s*,\s*$/.test(a)) n += 2; // "Curitiba, 10 de..."
      if (/(exame|ecg|eletro\w*|ergomet\w*|ecocard\w*|laborator\w*|impress\w*|inicio|a partir|desde|ultim\w*|periodo)[^\d]{0,25}$/.test(a)) n -= 4;
      l.push({ d, n });
    };
    const dig = s => s.replace(/o/g, '0').replace(/[il|]/g, '1');
    let r = /(^|[^\w\/.\-])([\doil|]{1,2})\s?([\/.\-])\s?([\doil|]{1,2})\s?\3\s?([\doil|]{4}|[\doil|]{2})(?![\w\/])/g, m;
    while ((m = r.exec(t))) if (/\d/.test(m[2] + m[4]) && /\d/.test(m[5])) poe(montaData(dig(m[5]), dig(m[4]), dig(m[2])), m.index + m[1].length, 0);
    r = /(^|[^\w])(\d{1,2}|1o)\s?[oº°]?\s*(?:dias?\s+)?(?:do mes\s+)?(?:de|\/|-|\.)?\s*([a-z]{3,10})\.?\s*(?:de|do ano de|\/|-|\.|,)?\s*(20\d\d|2\.0\d\d)(?!\d)/g;
    while ((m = r.exec(t))) { const k = mesDe(m[3]); if (k) poe(montaData(m[4].replace('.', ''), k, parseInt(m[2], 10)), m.index + m[1].length, 1); }
    r = /(^|[^\w])(20\d\d)-(\d\d)-(\d\d)(?!\d)/g;
    while ((m = r.exec(t))) poe(montaData(m[2], m[3], m[4]), m.index + m[1].length, 0);
    return l;
  }
  const FISICA = /ativ\w*\s+(?:\w+\s+){0,2}(?:fisic|esport|desport|recreat)|exercicio|esport|desport|academia|muscula|corrida|compet|futebol|futsal|volei|basquet|tenis|natacao|ciclis|atletis|educacao fisica|treinamento/;
  function aptidaoDe(t) {
    /* formulário com quadradinhos: vale só o que está marcado */
    const marca = []; let caixas = 0, m; const rc = /[(\[]\s*([xv✓✔*]?)\s*[)\]]\s*((?:nao\s+(?:esta\s+)?|in\s?)?apt[oa]s?(?:\s*\([oa]\))?(?:\s*,?\s*com\s+(?:restr|ressalv)\w*)?)/g;
    while ((m = rc.exec(t))) { caixas++; if (m[1]) marca.push(m[2]); }
    if (caixas > 1 || marca.length) {
      if (marca.length !== 1) return { apto: null, duvida: true };
      return { apto: /^(nao|in)/.test(marca[0]) ? 'inapto' : /com\s+(restr|ressalv)/.test(marca[0]) ? 'restricao' : 'apto' };
    }
    const SEM = /(?:\bnao\s+(?:\w+\s+){1,4}|\b(?:sem|ausencia de|inexist\w+(?: de)?|livre de|nenhuma?)\s+(?:\w+\s+){0,3})$/;
    const neg = (re, f) => { let x; re.lastIndex = 0; const o = []; while ((x = re.exec(t))) o.push([SEM.test(t.slice(Math.max(0, x.index - 60), x.index)), x.index]); return o.filter(y => y[0] === f); };
    const contra = /contra\s?-?\s?indica\w*/g, restr = /\b(?:restric\w*|ressalvas?|limitac\w*)\b(?!\s*:?\s*(?:nenhum|nao|sem\b|n\/a|-))/g;
    const inap = /\bin\s?apt[oa]\b|\bnao\s+(?:esta\s+|se\s+encontra\s+|encontra-?se\s+|foi\s+considerad[oa]\s+)?(?:apt[oa]|liberad[oa])\b|\bnao\s+pode\s+(?:praticar|realizar|participar)|sem\s+condicoes\s+de\s+(?:praticar|realizar)/;
    const nao = inap.test(t) || neg(contra, false).length > 0;
    /* "apto 302" em endereço não conta, e a frase precisa falar de atividade física */
    const u = t.replace(new RegExp(inap.source, 'g'), ' '), ra = /\bapt[oa]\b(?!\s*[.:,]?\s*(?:n\W{0,3})?\d)|\bem\s+(?:\w+\s+){0,3}condicoes\s+(?:\w+\s+){0,4}(?:para|de|a)\b|\bliberad[oa]\s+para|\bpode\s+(?:praticar|realizar|participar)|contra\s?-?\s?indica\w*/g;
    let sim = false, solto = false;
    while ((m = ra.exec(u))) {
      if (/^contra/.test(m[0]) && !SEM.test(u.slice(Math.max(0, m.index - 60), m.index))) continue;
      if (FISICA.test(u.slice(Math.max(0, m.index - 160), m.index + 200))) sim = true; else if (/^apt/.test(m[0])) solto = true;
    }
    if (nao && sim) return { apto: null, duvida: true };
    if (nao) return { apto: 'inapto' };
    if (sim) return { apto: neg(restr, false).length ? 'restricao' : 'apto' };
    return { apto: null, nota: solto ? 'geral' : /\bafasta\w*|\brepouso\b/.test(t) ? 'afastamento' : null };
  }
  function nomeBate(t, nome) {
    const ps = norm(nome).split(/[^a-z]+/).filter(x => x.length > 2 && !/^(das|dos)$/.test(x)); if (!ps.length) return null;
    const w = [...new Set(t.split(/[^a-z]+/))], tem = p => w.some(x => x === p || (p.length > 4 && Math.abs(x.length - p.length) < 2 && dist(x, p) <= 1));
    return tem(ps[0]) && tem(ps[ps.length - 1]);
  }
  function interpretar(texto, pessoa, hoje) {
    const t = norm(texto).replace(/\s+/g, ' '), r = { data: null, apto: null, nome: null, prazo: null, nota: null, duvida: false };
    if (t.replace(/[^a-z0-9]/g, '').length < 25) return r;
    const l = datas(t, pessoa.nasc, hoje || DB.dia(0)).sort((a, b) => b.n - a.n || (a.d < b.d ? 1 : -1));
    if (l.length) { r.data = l[0].d; r.duvida = l[0].n < 0 || l.some(x => x.d !== l[0].d && x.n === l[0].n); }
    const a = aptidaoDe(t); r.apto = a.apto; r.nota = a.nota || null; if (a.duvida) r.duvida = true;
    r.nome = nomeBate(t, pessoa.nome || '');
    const v = t.match(/valid\w*[^.\d]{0,30}(\d{1,3})\s*(?:\([a-z ]+\)\s*)?(dia|mes)/);
    if (v) { const n = +v[1] * (v[2] === 'dia' ? 1 : 30); if (n > 0 && n < 360) r.prazo = n; }
    return r;
  }

  /* ================= ler o arquivo ================= */
  const url = p => new URL('js/leitor/' + p, document.baseURI).href;
  const script = s => new Promise((ok, x) => { const e = document.createElement('script'); e.src = s; e.onload = ok; e.onerror = () => x(new Error('não carregou ' + s)); document.head.append(e); });
  const SIMD = () => { try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); } catch (e) { return false; } };
  async function motor() {
    if (!g.Tesseract) await script(url('tesseract.min.js'));
    return g.Tesseract.createWorker('por', 1, { workerPath: url('worker.min.js'), workerBlobURL: false, corePath: url(SIMD() ? 'tesseract-core-simd-lstm.wasm.js' : 'tesseract-core-lstm.wasm.js'), langPath: url('').replace(/\/$/, ''), gzip: true });
  }
  /* cópia em cinza, no tamanho bom para a leitura, girada se preciso */
  function tela(im, lado, giro) {
    const w = im.width, a = im.height, k = Math.min(lado / Math.max(w, a), 3), c = document.createElement('canvas'), deitado = giro % 180;
    c.width = Math.round((deitado ? a : w) * k); c.height = Math.round((deitado ? w : a) * k);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.filter = 'grayscale(1)';
    x.translate(c.width / 2, c.height / 2); x.rotate(giro * Math.PI / 180); x.drawImage(im, -w * k / 2, -a * k / 2, w * k, a * k); return c;
  }
  async function lerImagem(w, im) {
    const le = async (lado, giro) => (await w.recognize(tela(im, lado, giro))).data;
    let r = await le(2200, 0);
    if (r.confidence < 60) { /* foto de lado ou de cabeça para baixo */
      let m = { c: r.confidence, z: 0 }; for (const z of [90, 270, 180]) { const q = await le(1300, z); if (q.confidence > m.c + 8) m = { c: q.confidence, z }; }
      if (m.z) r = await le(2200, m.z);
    }
    return r.text;
  }
  async function texto(a, w) {
    const n = a.name || '', pdf = /\.pdf$/i.test(n) || (a.type === 'application/pdf' && !/\.(jpe?g|png|webp|hei[cf])$/i.test(n));
    if (!pdf) return lerImagem(await w(), await createImageBitmap(a));
    const L = await import(url('pdf.min.mjs')); L.GlobalWorkerOptions.workerSrc = url('pdf.worker.min.mjs');
    const tarefa = L.getDocument({ data: new Uint8Array(await a.arrayBuffer()), wasmUrl: url('wasm/'), isEvalSupported: false });
    try {
      const d = await tarefa.promise; let t = '';
      for (let n = 1; n <= Math.min(d.numPages, 3); n++) {
        const p = await d.getPage(n), s = (await p.getTextContent()).items.map(i => i.str + (i.hasEOL ? '\n' : ' ')).join('');
        t += s + '\n'; if (s.replace(/\s/g, '').length > 80) continue; // página escaneada: lê a imagem
        const v0 = p.getViewport({ scale: 1 }), v = p.getViewport({ scale: 2200 / Math.max(v0.width, v0.height) }), c = document.createElement('canvas');
        c.width = Math.round(v.width); c.height = Math.round(v.height); await p.render({ canvas: c, canvasContext: c.getContext('2d'), viewport: v }).promise;
        t += await lerImagem(await w(), c) + '\n';
      }
      return t;
    } finally { tarefa.destroy(); }
  }
  /* nunca trava o envio: se não der para ler em 90 segundos, devolve null e a organização confere */
  async function ler(a, pessoa) {
    let w = null, relogio; const pega = () => w || (w = motor());
    try { return interpretar(await Promise.race([texto(a, pega), new Promise((_, x) => { relogio = setTimeout(() => x(new Error('demorou')), 90000); })]), pessoa); }
    catch (e) { console.warn('Leitura do atestado:', e && e.message); return null; }
    finally { clearTimeout(relogio); if (w) w.then(x => x.terminate()).catch(() => {}); }
  }

  /* ================= situação ================= */
  const ate = d => DB.maisMeses(d, MESES);
  const SIT = { apto: ['Apto', 's-ok'], restricao: ['Apto com restrição', 's-ok'], conferir: ['Para conferir', 's-pend'], vencido: ['Vencido', 's-nao'], inapto: ['Não apto', 's-nao'], recusado: ['Recusado', 's-nao'], falta: ['Não enviado', ''] };
  const ESCREVEU = { apto: 'apto para atividade física', restricao: 'apto com restrição', inapto: 'não apto' };
  const aConferir = d => d.st === 'analise' || (d.st === 'ok' && !d.emissao);
  /* vale o atestado confirmado mais novo; um novo em análise não derruba o que ainda vale */
  function situacao(p) {
    const hoje = DB.dia(0), ds = (p && p.docs) || [], conf = ds.filter(d => d.emissao && d.aptidao).sort((a, b) => a.emissao < b.emissao ? 1 : -1)[0], pend = ds.filter(aConferir).pop(), fim = conf ? ate(conf.emissao) : '';
    const r = (k, d) => ({ k, nome: SIT[k][0], cor: SIT[k][1], doc: d || null, emissao: d && d.emissao || '', ate: d && d.emissao && k !== 'inapto' ? ate(d.emissao) : '', pend });
    if (conf && conf.aptidao !== 'inapto' && fim >= hoje) return { ...r(conf.aptidao, conf), perto: fim <= DB.dia(AVISO) };
    if (pend) return r('conferir', pend);
    if (conf) return r(conf.aptidao === 'inapto' ? 'inapto' : 'vencido', conf);
    return ds.length ? r('recusado', ds[ds.length - 1]) : r('falta');
  }
  const selo = (s, meu) => h`<span class="selo ${s.cor}">${s.k === 'conferir' && meu ? 'Em análise' : s.nome}</span>`;
  /* o que a leitura automática achou, em frases curtas: [texto, é problema] */
  function achados(d, meu) {
    const l = d.leitura, o = []; if (!l) return o;
    if (!l.data && !l.apto && !l.nota) return [['Não deu para ler o arquivo.', true]];
    if (l.data) { const f = ate(l.data); o.push(f >= DB.dia(0) ? [`Data ${fdata(l.data)}, dentro do prazo de 1 ano. Vale até ${fdata(f)}.`] : [`Data ${fdata(l.data)}. Passou de 1 ano, venceu em ${fdata(f)}.`, true]); }
    else o.push(['Não encontrei a data.', true]);
    o.push(l.apto ? [`O texto diz: ${ESCREVEU[l.apto]}.`, l.apto !== 'apto'] : [{ geral: 'Diz que está apto, mas não fala de atividade física.', afastamento: 'Parece atestado de afastamento, não de aptidão física.' }[l.nota] || 'Não encontrei se está apto para atividade física.', true]);
    if (l.nome === false) o.push([meu ? 'Não encontrei o nome da pessoa no arquivo.' : 'O nome não foi encontrado no arquivo. Confira se é da mesma pessoa.', true]);
    if (l.prazo) o.push([`O atestado diz que vale só ${l.prazo % 30 ? `${l.prazo} dias` : pl(l.prazo / 30, 'mês', 'meses')}.`, true]);
    if (l.duvida && !meu) o.push(['Há mais de uma data ou resposta no texto. Confira com atenção.', true]);
    return o;
  }
  const listaAchados = (d, meu) => { const l = achados(d, meu); return l.length ? h`<ul class="lido">${l.map(([t, ruim]) => h`<li class="${ruim ? 'ruim' : ''}">${t}</li>`)}</ul>` : ''; };

  /* ================= telas ================= */
  const pessoas = () => DB.s.usuarios.filter(u => DB.joga(u) && DB.liberado(u)).flatMap(u => [{ id: u.id, p: u, de: '' }, ...u.dependentes.map(d => ({ id: d.id, p: d, de: u.nome }))]);
  const pendentes = () => DB.s.usuarios.flatMap(u => [{ id: u.id, p: u }, ...u.dependentes.map(d => ({ id: d.id, p: d }))]).flatMap(x => x.p.docs.filter(aConferir).map(d => ({ ...x, d }))).sort((a, b) => a.d.em < b.d.em ? -1 : 1);
  const linha = x => h`<li><div><span><b>${x.p.nome}</b><small>${x.d.nome}, enviado em ${fdata(x.d.em)}</small>${x.d.leitura ? listaAchados(x.d) : h`<small>${x.d.st === 'ok' ? 'Falta informar a data.' : 'Ainda não foi lido.'}</small>`}</span><button class="b claro mini" data-ac="conferir-doc" data-p="${x.id}" data-d="${x.d.id}" aria-label="Conferir atestado de ${x.p.nome}">Conferir</button></div></li>`;
  const listaPendentes = max => { const l = pendentes(); return l.length ? h`<ul class="lista atestados">${l.slice(0, max || l.length).map(linha)}</ul>${max && l.length > max ? h`<p><a href="#/atestados">Ver todos os ${l.length}</a></p>` : ''}` : vazio('Nenhum atestado para conferir.'); };

  let filtro = '';
  const filtrar = v => { filtro = filtro === v ? '' : v; };
  function telaAdmin() {
    const l = pessoas().map(x => ({ ...x, s: situacao(x.p) })).sort((a, b) => a.p.nome.localeCompare(b.p.nome)), n = k => l.filter(x => x.s.k === k).length;
    if (filtro && !n(filtro)) filtro = '';
    const v = filtro ? l.filter(x => x.s.k === filtro) : l;
    return h`<h1>Atestado médico</h1><p>Cada atestado vale 1 ano a partir da data escrita nele.</p>
      <section><h2>Para conferir</h2>${listaPendentes()}</section>
      <section><h2>Situação de cada pessoa</h2><div class="filtros" role="group" aria-label="Mostrar só">${Object.keys(SIT).filter(n).map(k => h`<button data-ac="filtrar-at" data-v="${k}" aria-pressed="${filtro === k ? 'true' : 'false'}">${SIT[k][0]} <b>${n(k)}</b></button>`)}</div>
      ${campo('Buscar', cru('<input type="search" id="filtro" autocomplete="off">'), 'Nome ou matrícula.')}
      <div class="rola"><table class="pessoas"><thead><tr><th class="esq">Nome</th><th class="esq">Situação</th><th class="esq">Data do atestado</th><th class="esq">Vale até</th><th class="esq">Opções</th></tr></thead><tbody>${v.map(x => h`<tr data-busca="${norm(`${x.p.nome} ${x.p.matricula || ''} ${x.de}`)}"><td class="esq"><b>${x.p.nome}</b>${x.de ? h`<small>Dependente de ${DB.curto(x.de)}</small>` : ''}</td><td class="esq">${selo(x.s)}</td><td class="esq">${fdata(x.s.emissao) || '–'}</td><td class="esq">${fdata(x.s.ate) || '–'}${x.s.perto ? h`<small>Vence em breve</small>` : ''}</td><td class="esq">${x.s.doc ? h`<button class="texto" data-ac="conferir-doc" data-p="${x.id}" data-d="${x.s.doc.id}" aria-label="Ver atestado de ${x.p.nome}">Ver</button>` : ''}</td></tr>`)}</tbody></table></div></section>
      <section><h2>Relatório</h2><p class="nota">Todas as pessoas cadastradas, com a situação, a data e a validade do atestado.</p><div class="acoes"><button class="b claro" data-ac="baixar" data-r="atestados">PDF</button><button class="b claro" data-ac="baixar" data-r="atestados-x">Excel</button></div></section>
      ${DB.real ? h`<section><h2>Atestados abertos</h2><p class="nota">Cada vez que um administrador abre um atestado, fica registrado quem foi e quando.</p><p><button class="b claro" data-ac="aberturas">Ver registros</button></p></section>` : ''}`;
  }
  /* frase para a própria pessoa */
  function recado(s) {
    return { apto: `Vale até ${fdata(s.ate)}.${s.perto ? ' Está perto de vencer: envie um novo.' : ''}`, restricao: `Vale até ${fdata(s.ate)}. O médico indicou restrição.${s.perto ? ' Está perto de vencer: envie um novo.' : ''}`, conferir: 'A organização ainda vai conferir.', vencido: `Venceu em ${fdata(s.ate)}. Envie um novo.`, inapto: 'O atestado diz que não está apto para atividade física.', recusado: 'O arquivo não foi aceito. Envie outro.', falta: 'Envie uma foto ou um PDF do atestado.' }[s.k];
  }
  const cartao = (id, p, quem) => { const s = situacao(p); return h`<section class="bloco"><div class="at-cab"><h2>${quem}</h2>${selo(s, true)}</div><p>${recado(s)}</p>${g.T.docs({ ...p, id })}</section>`; };
  function telaMinha(u) {
    return h`<h1>Atestado médico</h1><p>O atestado precisa dizer que a pessoa está apta para atividade física. Ele vale 1 ano a partir da data escrita nele.</p>
      ${cartao(u.id, u, 'Seu atestado')}${u.dependentes.map(d => cartao(d.id, d, d.nome))}
      <p class="nota">${DB.real ? 'O arquivo é lido no seu próprio aparelho e só você e a organização podem abrir.' : 'Nesta demonstração a leitura funciona de verdade, no seu aparelho, mas o arquivo não é guardado.'}</p>`;
  }
  const ver = () => { const u = DB.eu(); return u.admin ? telaAdmin() : telaMinha(u); };

  /* janela em que o administrador confirma a data e a aptidão */
  const prazo = v => !v ? '' : v > DB.dia(0) ? 'A data não pode ser depois de hoje.' : ate(v) >= DB.dia(0) ? `Dentro do prazo. Vale até ${fdata(ate(v))}.` : `Passou de 1 ano. Venceu em ${fdata(ate(v))}.`;
  function janela(pid, did, lendo) {
    const p = DB.pessoa(pid), d = p.docs.find(x => x.id === did), l = d.leitura || {}, data = d.emissao || l.data || '', ap = d.aptidao || l.apto || '';
    return h`<h2>${p.nome}</h2><p>${d.nome}, enviado em ${fdata(d.em)}</p>
      ${DB.real ? h`<p><button class="b claro" data-ac="abrir-doc" data-p="${pid}" data-d="${did}">Abrir atestado</button></p>` : ''}
      <h3>Leitura automática</h3>${lendo ? h`<p role="status">Lendo o atestado. Pode levar até 1 minuto.</p>` : d.leitura ? listaAchados(d) : h`<p class="nota">Não deu para ler. Abra o arquivo e preencha abaixo.</p>`}
      <form data-form="conferir-doc" data-p="${pid}" data-d="${did}">
      ${campo('Data escrita no atestado', h`<input name="emissao" id="at-data" type="date" min="2000-01-01" max="${DB.dia(0)}" value="${data}" required>`)}<p class="nota" id="at-prazo" aria-live="polite">${prazo(data)}</p>
      <fieldset class="escolha"><legend>O que o médico escreveu</legend>${[['apto', 'Apto para atividade física'], ['restricao', 'Apto com restrição'], ['inapto', 'Não apto']].map(([k, n]) => h`<label><input type="radio" name="aptidao" value="${k}" required ${cru(k === ap ? 'checked' : '')}><span><b>${n}</b></span></label>`)}</fieldset>
      <p class="erro" role="alert"></p><div class="acoes"><button class="b">Confirmar</button><button type="button" class="b perigoso" data-ac="recusar-doc" data-p="${pid}" data-d="${did}">Recusar arquivo</button><button type="button" class="b claro" data-ac="fechar">Fechar</button></div>
      <p class="nota">Recuse se o arquivo estiver ilegível, for de outra pessoa ou não for um atestado.</p></form>`;
  }
  const lendo = h`<h2>Lendo o atestado</h2><p role="status">Estou procurando a data e se o médico escreveu que está apto. Pode levar até 1 minuto. Não feche esta tela.</p><div class="carrega" aria-hidden="true"></div>`;
  const resposta = (p, l) => h`<h2>Atestado enviado</h2>${l ? listaAchados({ leitura: l }, true) : h`<p>Não deu para ler o arquivo aqui.</p>`}<p>${l && l.data && ate(l.data) < DB.dia(0) ? 'Envie um atestado mais novo para poder participar.' : 'A organização vai conferir e confirmar.'}</p><div class="acoes"><button class="b" data-ac="fechar">Entendi</button></div>`;

  g.Atestado = { ler, interpretar, situacao, selo, ate, SIT, pendentes, listaPendentes, ver, filtrar, janela, prazo, lendo, resposta, listaAchados };
})(window);
