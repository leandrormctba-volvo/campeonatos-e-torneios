/* Simulação do torneio: uma cópia da etapa que vive só na memória desta aba.
   Usa as mesmas telas e regras do torneio de verdade, mas nada é gravado, nem no navegador nem no banco. */
(function (g) {
  'use strict';
  const R = g.Regras, DB = g.DB, M = DB.naMemoria, ID = 'sim';
  let sim = null, pessoas = {};
  const sorte = n => Math.floor(Math.random() * n);

  const campReal = DB.camp, pessoaReal = DB.pessoa;
  DB.camp = id => id === ID ? sim : campReal(id);
  DB.pessoa = id => pessoas[id] || pessoaReal(id);
  ['desfazerSorteio', 'saiu', 'voltou', 'encerrar', 'lancar'].forEach(k => { const real = DB[k]; DB[k] = (e, ...a) => e.sim ? M[k](e, ...a) : real(e, ...a); });
  const sortearReal = DB.sortear;
  DB.sortear = (c, ...a) => c.sim ? M.sortear(c, ...a) : sortearReal(c, ...a);

  const EQUIPES = ['Águias', 'Falcões', 'Leões', 'Tigres', 'Lobos', 'Touros', 'Panteras', 'Tubarões', 'Dragões', 'Veteranos', 'Corujas', 'Raposas', 'Búfalos', 'Cometas', 'Trovões', 'Titãs'];
  const PAISES = ['Brasil', 'Suécia', 'Argentina', 'Itália', 'Alemanha', 'França', 'Japão', 'Portugal', 'Espanha', 'México', 'Holanda', 'Uruguai', 'Chile', 'Canadá', 'Noruega', 'Bélgica', 'Colômbia', 'Grécia', 'Dinamarca', 'Austrália', 'Croácia', 'Marrocos', 'Peru', 'Irlanda'];
  function inventar(t) {
    const N = DB.nomes, lista = t.categoria === 'Feminino' ? N.F : t.categoria === 'Masculino' ? N.H : N.H.concat(N.F);
    let nome, v = 0; do { nome = `${lista[sorte(lista.length)]} ${N.N[sorte(N.N.length)]}`; } while (t.usados.has(nome) && ++v < 400);
    t.usados.add(nome);
    const id = `sim-p${Object.keys(pessoas).length}`;
    pessoas[id] = { id, nome, resp: { id: null, nome: '' }, docs: [] };
    return { pid: id, nome, st: 'ok' };
  }

  const tipo = c => R.MODALIDADES[c.modalidade].tipo;
  const Simulacao = {
    /* quantidade sugerida: a de inscritos, ou um número comum quando ainda há poucos */
    sugestao(c, i) { const n = c.etapas[i].equipes.length; return n >= 4 ? n : { equipe: 8, dupla: 16, individual: 18 }[tipo(c)]; },
    criar(c, i, n) {
      const e = c.etapas[i], ti = tipo(c), t = { categoria: c.categoria, usados: new Set() }; pessoas = {};
      const eqs = JSON.parse(JSON.stringify(e.equipes.slice(0, n)));
      eqs.forEach(x => x.membros.forEach(m => t.usados.add(DB.nomeMembro(m))));
      const nomes = EQUIPES.filter(x => !eqs.some(q => DB.norm(q.nome) === DB.norm(x)));
      for (let k = eqs.length; k < n; k++) {
        const membros = Array.from({ length: { equipe: Math.min(8, c.max), dupla: 2, individual: 1 }[ti] }, () => inventar(t));
        if (c.evento === 'olimpiadas') { // países inventados, numerados como nas inscrições
          let q = c.porPais || { dupla: 3, equipe: 1, individual: 2 }[ti], pais; while (!(pais = PAISES.find(p => eqs.filter(x => x.pais === p).length < q))) q++;
          let num = 1; while (eqs.some(x => x.nome === `${pais} ${num}`)) num++;
          eqs.push({ id: `sim-t${k}`, nome: ti === 'individual' ? pais : `${pais} ${num}`, pais, rep: null, token: '', membros }); continue;
        }
        eqs.push({ id: `sim-t${k}`, nome: ti === 'equipe' ? nomes.shift() || `Equipe ${k + 1}` : '', rep: null, token: '', membros });
      }
      sim = { ...JSON.parse(JSON.stringify({ ...c, etapas: [] })), id: ID, sim: { c: c.id, i, reais: Math.min(n, e.equipes.length), n },
        etapas: [{ n: e.n, sim: true, data: e.data, inscAte: e.inscAte, encerrada: true, equipes: eqs, cfg: { pts: R.MODALIDADES[c.modalidade].pts.slice() }, sorteio: null, res: {}, saidas: [], seq: 0 }] };
      return sim;
    },
    sair() { const v = sim && sim.sim; sim = null; pessoas = {}; return v; },
    /* inventa resultados: só a próxima rodada ou o torneio inteiro */
    jogar(tudo) {
      const e = sim.etapas[0], livre = R.semJogos(e.cfg.sistema); let feitos = 0;
      for (let v = 0; v < 400; v++) {
        const m = R.montar(e); if (!m || m.completo) break;
        if (livre) { const vivos = e.sorteio.grupos[0].filter(id => !m.lugar[id]); if (vivos.length < (e.cfg.sistema === 'saida' ? 2 : 1)) break; M.saiu(e, vivos[sorte(vivos.length)]); feitos++; }
        else {
          const ab = m.jogos.filter(j => !j.oculto && j.pronto && !j.r); if (!ab.length) break;
          ab.filter(j => j.rodada === ab[0].rodada && j.lado === ab[0].lado).forEach(j => { M.lancar(e, j, resultado(e, j)); feitos++; });
        }
        if (!tudo) break;
      }
      return feitos;
    }
  };
  function resultado(e, j) {
    const pc = R.MODALIDADES[sim.modalidade].placar, r = { ok: true, a: 0, b: 0, ev: [], data: e.data, hora: '', local: '' }, vence = sorte(2) ? 'a' : 'b';
    if (pc === 'vencedor') r[vence] = 1;
    else if (pc === 'sets') { r[vence] = 2; r[vence === 'a' ? 'b' : 'a'] = sorte(2); }
    else if (pc === 'pontos') { r.a = 38 + sorte(35); r.b = 38 + sorte(35); if (r.a === r.b) r[vence]++; }
    else {
      r.a = sorte(5); r.b = sorte(5);
      if (r.a === r.b && j.lado !== 'R') { r.pa = vence === 'a' ? 4 : 3; r.pb = vence === 'a' ? 3 : 4; }
      [[j.a, r.a], [j.b, r.b]].forEach(([t, q]) => {
        const at = DB.equipe(e, t).membros.filter(m => m.st === 'ok' && m.pid); if (!at.length) return;
        for (let z = 0; z < q; z++) r.ev.push({ t, m: at[sorte(Math.min(5, at.length))].pid, tipo: 'gol', q: 1 });
        if (sorte(2)) r.ev.push({ t, m: at[sorte(at.length)].pid, tipo: 'amarelo', q: 1 });
        if (!sorte(12)) r.ev.push({ t, m: at[sorte(at.length)].pid, tipo: 'vermelho', q: 1 });
      });
    }
    if (pc === 'pontos') [[j.a, r.a], [j.b, r.b]].forEach(([t, q]) => { const at = DB.equipe(e, t).membros.filter(m => m.st === 'ok' && m.pid), s = {}; for (let f = q; f > 0 && at.length;) { const v = Math.min(f, 2 + sorte(2)), m = at[sorte(at.length)].pid; s[m] = (s[m] || 0) + v; f -= v; } Object.entries(s).forEach(([m, v]) => r.ev.push({ t, m, tipo: 'ponto', q: v })); });
    if (pc === 'sets') { const t = j[vence], at = DB.equipe(e, t).membros.filter(m => m.st === 'ok' && m.pid); if (at.length) r.ev.push({ t, m: at[sorte(at.length)].pid, tipo: 'destaque', q: 1 }); }
    return r;
  }
  g.Simulacao = Simulacao;
})(window);
