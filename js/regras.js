/* Regras do jogo: sorteio, grupos, chaves, classificação e ranking.
   Só cálculo, sem tela. As partidas são sempre recalculadas a partir do sorteio + resultados lançados. */
(function (g) {
  'use strict';
  const BYE = '-';
  const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const FASES = { 2: 'Final', 4: 'Semifinal', 8: 'Quartas de final', 16: 'Oitavas de final', 32: '16 avos de final' };

  /* pts: vitória, empate, derrota. No vôlei há mais dois: vitória e derrota no set decisivo (3 a 2 ou 2 a 1) */
  const MODALIDADES = {
    campo:   { nome: 'Futebol de campo',  tipo: 'equipe', max: 22, pts: [3, 1, 0], placar: 'gols',   piso: '#0c5868', arte: 'campo' },
    fut7:    { nome: 'Futebol 7',         tipo: 'equipe', max: 15, pts: [3, 1, 0], placar: 'gols',   piso: '#0c5868', arte: 'campo' },
    fut7l:   { nome: 'Futebol 7 livre',   tipo: 'equipe', max: 15, pts: [3, 1, 0], placar: 'gols',   piso: '#0c5868', arte: 'campo' },
    futsal:  { nome: 'Futsal',            tipo: 'equipe', max: 12, pts: [3, 1, 0], placar: 'gols',   piso: '#0b1a1e', arte: 'campo' },
    volei:   { nome: 'Voleibol',          tipo: 'equipe', max: 14, pts: [3, 0, 0, 2, 1], placar: 'sets',   piso: '#073f4b', arte: 'volei' },
    basquete:{ nome: 'Basquetebol',       tipo: 'equipe', max: 12, pts: [3, 0, 0], placar: 'pontos', piso: '#0b1a1e', arte: 'basquete' },
    truco:   { nome: 'Truco',             tipo: 'dupla',  max: 2,  pts: [1, 0, 0], placar: 'vencedor', piso: '#0b1a1e', arte: 'cartas' },
    poker:   { nome: 'Poker',             tipo: 'individual', max: 1, pts: [1, 0, 0], placar: 'vencedor', piso: '#073f4b', arte: 'cartas' }
  };
  /* Olimpíadas Empresariais. tipos: de que jeito a modalidade pode ser disputada. corrida: começa na ordem de chegada; chegada: aceita esse sistema */
  const OLIMPIADAS = {
    futebol:   { nome: 'Futebol', tipo: 'equipe', max: 22, pts: [3, 1, 0], placar: 'gols', piso: '#0c5868', arte: 'campo' },
    volei: null, basquete: null, // as mesmas dos torneios anuais
    areia:     { nome: 'Vôlei de areia', tipo: 'dupla', max: 2, pts: [3, 0, 0, 2, 1], placar: 'sets', piso: '#0c5868', arte: 'areia' },
    beach:     { nome: 'Beach tennis', tipo: 'dupla', max: 2, pts: [1, 0, 0], placar: 'sets', piso: '#0b1a1e', arte: 'areia' },
    tenismesa: { nome: 'Tênis de mesa', tipo: 'individual', max: 1, pts: [1, 0, 0], placar: 'sets', piso: '#0c5868', arte: 'mesa', tipos: ['individual', 'dupla'] },
    tenis:     { nome: 'Tênis de campo', tipo: 'individual', max: 1, pts: [1, 0, 0], placar: 'sets', piso: '#073f4b', arte: 'tenis', tipos: ['individual', 'dupla'] },
    futebolf:  { nome: 'Futebol feminino', tipo: 'equipe', max: 22, pts: [3, 1, 0], placar: 'gols', piso: '#0b1a1e', arte: 'campo', categoria: 'Feminino' },
    atletismo: { nome: 'Atletismo', tipo: 'individual', max: 1, pts: [1, 0, 0], placar: 'vencedor', piso: '#0b1a1e', arte: 'pista', corrida: true, chegada: true, tipos: ['individual', 'equipe'] },
    natacao:   { nome: 'Natação', tipo: 'individual', max: 1, pts: [1, 0, 0], placar: 'vencedor', piso: '#073f4b', arte: 'piscina', corrida: true, chegada: true, tipos: ['individual', 'equipe'] },
    corrida:   { nome: 'Corrida', tipo: 'individual', max: 1, pts: [1, 0, 0], placar: 'vencedor', piso: '#0c5868', arte: 'rua', corrida: true, chegada: true, tipos: ['individual', 'equipe'] },
    bike:      { nome: 'Bike', tipo: 'individual', max: 1, pts: [1, 0, 0], placar: 'vencedor', piso: '#0b1a1e', arte: 'bike', corrida: true, chegada: true, tipos: ['individual', 'equipe'] },
    extra1:    { nome: 'Prova extra 1', tipo: 'equipe', max: 15, pts: [1, 0, 0], placar: 'vencedor', piso: '#0c5868', arte: 'podio', chegada: true, tipos: ['equipe', 'dupla', 'individual'] },
    extra2:    { nome: 'Prova extra 2', tipo: 'equipe', max: 15, pts: [1, 0, 0], placar: 'vencedor', piso: '#073f4b', arte: 'podio', chegada: true, tipos: ['equipe', 'dupla', 'individual'] }
  };
  const ANUAIS = Object.keys(MODALIDADES), MODO = { equipe: ['_e', ' por equipes', 8], dupla: ['_d', ' em duplas', 2], individual: ['_i', ' individual', 1] };
  /* cada jeito de disputar vira uma modalidade: tenis, tenis_d, corrida_e... */
  const chaveDe = (base, tipo) => { const m = MODALIDADES[base]; return m.tipo === tipo ? base : base + MODO[tipo][0]; };
  Object.entries(OLIMPIADAS).forEach(([k, m]) => {
    if (!m) return; MODALIDADES[k] = { ...m, base: k };
    (m.tipos || []).filter(x => x !== m.tipo).forEach(x => { MODALIDADES[k + MODO[x][0]] = { ...m, base: k, tipo: x, nome: m.nome + MODO[x][1], max: MODO[x][2] }; });
  });
  const SISTEMAS = {
    rodizio: { nome: 'Rodízio no grupo', texto: 'Todos jogam contra todos dentro do grupo.' },
    simples: { nome: 'Eliminatória simples', texto: 'Perdeu uma, está fora.' },
    dupla:   { nome: 'Eliminatória dupla', texto: 'Precisa perder duas para sair. Quem perde a primeira vai para a repescagem.' },
    saida:   { nome: 'Ordem de saída', texto: 'Sem chave. Você toca em quem saiu e a colocação é montada de trás para frente.' }
  };
  SISTEMAS.chegada = { nome: 'Ordem de chegada', texto: 'Sem chave. Você toca em quem chegou, do 1º lugar em diante.' };
  const semJogos = s => s === 'saida' || s === 'chegada';
  /* sistemas que fazem sentido na modalidade */
  const sistemasDe = m => Object.keys(SISTEMAS).filter(k => k === 'chegada' ? m.chegada : k === 'saida' ? m.tipo !== 'equipe' && !m.chegada : true);
  /* 1º ao 18º lugar; do 19º em diante vale RESTO */
  const PONTOS_RANKING = [22, 20, 18, 16, 14, 14, 12, 12, 10, 10, 8, 8, 7, 7, 6, 6, 5, 5];
  const PONTOS_RESTO = 4;
  const AMARELOS = 2; // amarelos acumulados que suspendem por um jogo (futebol)

  function acaso(n) { // inteiro sem viés, 0..n-1
    const lim = Math.floor(4294967296 / n) * n, b = new Uint32Array(1);
    do { crypto.getRandomValues(b); } while (b[0] >= lim);
    return b[0] % n;
  }
  function embaralhar(l, rnd) {
    const a = l.slice(); rnd = rnd || acaso;
    for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function tamanhos(n, gr) { return Array.from({ length: gr }, (_, i) => Math.floor(n / gr) + (i < n % gr ? 1 : 0)); }
  function composicao(n, gr) {
    const c = {}; tamanhos(n, gr).forEach(t => c[t] = (c[t] || 0) + 1);
    return Object.keys(c).map(Number).sort((a, b) => b - a).map(t => `${c[t]} ${c[t] > 1 ? 'grupos' : 'grupo'} de ${t}`).join(' e ');
  }
  /* de(id): país de cada inscrição. Quem é do mesmo país cai em grupos diferentes; se não couber, fica o mais espalhado possível.
     Em chave única, os do mesmo país ficam longe um do outro. */
  function sortear(ids, gr, rnd, de, chave) {
    const out = Array.from({ length: gr }, () => []), m = embaralhar(ids, rnd); de = de || (x => x); rnd = rnd || acaso;
    const unicos = new Set(m.map(de)).size === m.length;
    if (gr === 1) {
      if (!chave || unicos) return [m];
      let P = 2; while (P < m.length) P *= 2;
      const pos = ordemSementes(P);
      const custo = l => { let c = 0; for (let q = 2, w = P * P; q <= P; q *= 2, w /= 4) for (let i = 0; i < P; i += q) { const v = {}; for (let z = i; z < i + q; z++) { const id = l[pos[z]]; if (id === undefined) continue; const k = de(id); if (v[k]) c += w; v[k] = 1; } } return c; };
      let bom = m, cb = custo(m); for (let z = 0; z < 600; z++) { const x = embaralhar(m, rnd), c = custo(x); if (c < cb) { bom = x; cb = c; } }
      return [bom];
    }
    if (unicos) { m.forEach((id, i) => out[i % gr].push(id)); return out; }
    /* distribui país por país, um por grupo, e depois mistura com trocas que não juntam ninguém */
    let i = 0; [...new Set(m.map(de))].forEach(p => m.filter(x => de(x) === p).forEach(x => out[i++ % gr].push(x)));
    const tem = (g, p, menos) => g.filter(x => x !== menos && de(x) === p).length;
    for (let z = 0; z < ids.length * 12; z++) {
      const a = out[rnd(gr)], b = out[rnd(gr)]; if (a === b) continue;
      const x = rnd(a.length), y = rnd(b.length), pa = de(a[x]), pb = de(b[y]);
      if (pa === pb || tem(b, pa, b[y]) > tem(a, pa, a[x]) || tem(a, pb, a[x]) > tem(b, pb, b[y])) continue;
      [a[x], b[y]] = [b[y], a[x]];
    }
    return out.map(x => embaralhar(x, rnd));
  }
  /* Verifica se o formato cabe no número de inscritos. Devolve texto do erro ou ''. */
  function validar(n, cfg) {
    if (n < 2) return 'São necessários pelo menos 2 inscritos para sortear.';
    if (semJogos(cfg.sistema)) return '';
    const G = cfg.grupos, F = cfg.final;
    if (G * 2 > n) return `Com ${n} inscritos dá para formar no máximo ${Math.floor(n / 2)} grupos.`;
    if (G > 1 && !F) return 'Com mais de um grupo é preciso escolher uma fase final.';
    if (F && !(G === 1 && cfg.sistema !== 'rodizio')) {
      if (F > n) return `${FASES[F]} precisa de ${F} classificados e há ${n} inscritos.`;
      if (G > F) return `Com ${G} grupos, a fase final precisa começar com pelo menos ${G} classificados.`;
      const base = Math.floor(F / G), extra = F - base * G, t = tamanhos(n, G);
      if (Math.min(...t) < base || t.filter(x => x > base).length < extra) return `${FASES[F]}: não há equipes suficientes em cada grupo para classificar ${F}.`;
    }
    return '';
  }
  function sugestao(n, tipo, corrida) {
    if (corrida) return { sistema: 'chegada', grupos: 1, final: 0, terceiro: false };
    if (tipo === 'individual') return { sistema: 'saida', grupos: 1, final: 0, terceiro: false };
    if (tipo === 'dupla') { // grupos de 4, todos contra todos, e depois eliminatória simples
      const G = Math.min(8, Math.max(1, Math.round(n / 4))), c = { sistema: 'rodizio', grupos: G, final: 0, terceiro: n >= 4 };
      const alvo = G === 1 ? 2 : G === 2 ? 4 : G <= 4 ? 8 : 16;
      if (n >= 4) c.final = [16, 8, 4, 2].filter(f => f <= alvo).find(f => !validar(n, { ...c, final: f })) || 0;
      return c;
    }
    const G = n <= 5 ? 1 : n <= 11 ? 2 : n <= 20 ? 4 : 8;
    return { sistema: 'rodizio', grupos: G, final: n < 4 ? 0 : G <= 2 ? 4 : G === 4 ? 8 : 16, terceiro: n >= 4 };
  }
  function textoClassificacao(G, F) {
    const base = Math.floor(F / G), extra = F - base * G;
    let t = base === 1 ? 'Classifica o 1º de cada grupo' : `Classificam os ${base} primeiros de cada grupo`;
    if (G === 1) t = `Classificam os ${F} primeiros`;
    if (extra) t += ` e ${extra === 1 ? `o melhor ${base + 1}º colocado` : `os ${extra} melhores ${base + 1}ºs colocados`}`;
    return t + '.';
  }

  /* ---------- montagem das partidas ---------- */
  function rodizio(ids, pre) {
    const l = ids.slice(); if (l.length % 2) l.push(BYE);
    const n = l.length, out = [];
    for (let r = 0; r < n - 1; r++) {
      for (let i = 0; i < n / 2; i++) {
        let a = l[i], b = l[n - 1 - i];
        if (a === BYE || b === BYE) continue;
        if (i === 0 && r % 2) [a, b] = [b, a];
        out.push({ k: `${pre}R${r}-${i}`, rodada: `Rodada ${r + 1}`, lado: 'R', A: { t: a }, B: { t: b } });
      }
      l.splice(1, 0, l.pop());
    }
    /* na ordem de ler: o 1º contra todos, depois o 2º contra os que faltam */
    const o = s => ids.indexOf(s.t);
    out.forEach(j => { if (o(j.A) > o(j.B)) [j.A, j.B] = [j.B, j.A]; });
    return out.sort((x, y) => o(x.A) - o(y.A) || o(x.B) - o(y.B));
  }
  function ordemSementes(p) { let o = [0]; while (o.length < p) { const s = o.length * 2; o = o.flatMap(x => [x, s - 1 - x]); } return o; }
  /* srcs: lista na ordem de semente (simples/dupla) ou já na ordem da chave (naOrdem) */
  function eliminatoria(srcs, pre, o) {
    let P = 2; while (P < srcs.length) P *= 2;
    const pos = o.naOrdem ? srcs : ordemSementes(P).map(i => srcs[i] || { bye: 1 });
    const out = [], K = Math.log2(P), W = [];
    let ant = pos;
    for (let r = 1; r <= K; r++) {
      const ks = [], q = P / 2 ** r, ult = r === K;
      for (let i = 0; i < q; i++) {
        const k = `${pre}W${r}-${i}`; ks.push(k);
        out.push({ k, lado: 'V', ult: ult && !o.dupla, elimina: !o.dupla && !(o.terceiro && q === 2),
          rodada: o.dupla ? (ult ? 'Final dos invictos' : `${r}ª rodada`) : (FASES[q * 2] || `${r}ª rodada`), A: ant[2 * i], B: ant[2 * i + 1] });
      }
      W.push(ks); ant = ks.map(k => ({ v: k }));
    }
    if (!o.dupla) {
      if (o.terceiro && K >= 2) {
        const s = W[K - 2], f = out.pop();
        out.push({ k: `${pre}T`, lado: 'T', rodada: 'Disputa de 3º lugar', A: { p: s[0] }, B: { p: s[1] } }, f);
      }
      return { jogos: out, campeao: { v: W[K - 1][0] } };
    }
    /* repescagem */
    const rep = [];
    let l = W[0].map(k => ({ p: k })), n = 1;
    const par = (lista, nome) => { const ks = []; for (let i = 0; i < lista.length; i += 2) { const k = `${pre}L${n}-${i / 2}`; ks.push(k); rep.push({ k, lado: 'P', elimina: true, rodada: nome, nivel: n, A: lista[i], B: lista[i + 1] }); } n++; return ks.map(k => ({ v: k })); };
    if (l.length > 1) l = par(l, 'Repescagem 1');
    for (let r = 2; r <= K; r++) {
      let c = W[r - 1].map(k => ({ p: k })); if (r === 2) c.reverse();
      l = par(l.flatMap((x, i) => [x, c[i]]), r === K ? 'Final da repescagem' : `Repescagem ${n}`);
      if (r < K) l = par(l, `Repescagem ${n}`);
    }
    /* intercala: a rodada de repescagem vem depois da rodada que a alimenta */
    const ordem = [], nivelMax = r => r === 1 ? 1 : 2 * r - 1;
    let feito = 0;
    for (let r = 1; r <= K; r++) {
      out.filter(j => j.k.startsWith(`${pre}W${r}-`)).forEach(j => ordem.push(j));
      rep.filter(j => j.nivel > feito && j.nivel <= nivelMax(r)).forEach(j => ordem.push(j)); feito = nivelMax(r);
    }
    const wb = { v: W[K - 1][0] }, lb = l[0];
    if (!o.grandeFinal) return { jogos: ordem, campeao: wb, segundo: lb };
    ordem.push({ k: `${pre}GF`, lado: 'F', gf: true, rodada: 'Final', A: wb, B: lb });
    ordem.push({ k: `${pre}GX`, lado: 'F', extra: `${pre}GF`, rodada: 'Final, jogo extra', A: wb, B: lb });
    return { jogos: ordem, campeao: { v: `${pre}GX` } };
  }

  /* ---------- resolução ---------- */
  function resolver(defs, res, M) {
    const val = s => s.t !== undefined ? s.t : s.bye ? BYE : s.v ? M[s.v].w : s.p ? M[s.p].l : undefined;
    defs.forEach(d => {
      const j = Object.assign({}, d, { a: val(d.A), b: val(d.B) });
      M[d.k] = j;
      if (d.extra) {
        const f = M[d.extra];
        if (f.w === undefined) { j.oculto = true; return; }
        if (f.w === f.a) { j.oculto = true; j.w = f.w; return; }
      }
      if (j.a === BYE || j.b === BYE) {
        j.oculto = true;
        if (j.a === BYE) { j.w = j.b; j.l = BYE; } else { j.w = j.a; j.l = BYE; }
        return;
      }
      j.pronto = j.a !== undefined && j.b !== undefined;
      let r = res[d.k];
      if (r && r.ok && r.ta === j.b && r.tb === j.a) r = { ...r, ta: r.tb, tb: r.ta, a: r.b, b: r.a, pa: r.pb, pb: r.pa }; // lançado com os lados trocados
      j.info = r || {};
      if (j.pronto && r && r.ok && r.ta === j.a && r.tb === j.b) {
        j.r = r;
        const x = r.a - r.b || (r.pa || 0) - (r.pb || 0);
        if (x > 0) { j.w = j.a; j.l = j.b; } else if (x < 0) { j.w = j.b; j.l = j.a; } else j.empate = true;
        if (j.gf) j.elimina = j.w === j.b ? false : true;
        if (j.extra) j.elimina = true;
      }
    });
  }
  function tabela(ids, jogos, pts) {
    const T = {}; ids.forEach((id, i) => T[id] = { id, i, P: 0, J: 0, V: 0, E: 0, D: 0, GP: 0, GC: 0, SG: 0 });
    jogos.forEach(j => {
      if (!j.r) return;
      const A = T[j.a], B = T[j.b], x = j.r.a, y = j.r.b, dec = pts.length > 3 && Math.abs(x - y) === 1 && Math.max(x, y) > 1, vit = dec ? pts[3] : pts[0], der = dec ? pts[4] : pts[2];
      A.J++; B.J++; A.GP += x; A.GC += y; B.GP += y; B.GC += x;
      if (x > y) { A.V++; B.D++; A.P += vit; B.P += der; }
      else if (y > x) { B.V++; A.D++; B.P += vit; A.P += der; }
      else { A.E++; B.E++; A.P += pts[1]; B.P += pts[1]; }
    });
    const l = Object.values(T); l.forEach(t => t.SG = t.GP - t.GC);
    return l.sort((a, b) => b.P - a.P || b.V - a.V || b.SG - a.SG || b.GP - a.GP || a.i - b.i);
  }
  const aprov = (a, b) => (b.P / (b.J || 1)) - (a.P / (a.J || 1)) || (b.SG / (b.J || 1)) - (a.SG / (a.J || 1)) || (b.GP / (b.J || 1)) - (a.GP / (a.J || 1));

  /* etapa: {cfg:{sistema,grupos,final,terceiro,pts}, sorteio:{grupos:[[id]]}, res:{}, saidas:[]} */
  function montar(e) {
    if (!e.sorteio) return null;
    const c = e.cfg, res = e.res || {}, gs = e.sorteio.grupos, ids = gs.flat(), N = ids.length;
    const lugar = {}; // id -> colocação já definida
    const fim = (campeao, jogos, grupos, finais, classificados) => {
      let n = 0; const num = {};
      jogos.forEach(j => { if (!j.oculto) num[j.k] = j.n = ++n; });
      const M = Object.fromEntries(jogos.map(j => [j.k, j]));
      const rot = s => {
        if (!s) return 'A definir'; if (s.vaga) return s.vaga;
        const j = M[s.v || s.p]; if (!j) return 'A definir';
        if (j.oculto && !j.extra) { const o = [j.A, j.B].find(x => !x.bye && !(x.p && M[x.p].oculto)); return s.p ? 'A definir' : rot(o); }
        return `${s.v ? 'Vencedor' : 'Perdedor'} do jogo ${j.n}`;
      };
      jogos.forEach(j => { j.ra = rot(j.A); j.rb = rot(j.B); });
      const ordem = Object.keys(lugar).sort((a, b) => lugar[a] - lugar[b]);
      return { N, grupos, finais, jogos, lugar, ordem, campeao, classificados, completo: ordem.length === N };
    };
    if (c.sistema === 'saida') {
      const s = (e.saidas || []).filter(x => ids.includes(x));
      s.forEach((id, i) => lugar[id] = N - i);
      let camp; if (s.length >= N - 1) { camp = ids.find(x => !s.includes(x)) || s[N - 1]; lugar[camp] = 1; }
      return fim(camp, [], [], null, []);
    }
    if (c.sistema === 'chegada') {
      const s = (e.saidas || []).filter(x => ids.includes(x)), acabou = s.length === N || !!(c.fim && s.length);
      s.forEach((id, i) => lugar[id] = i + 1);
      return { ...fim(acabou ? s[0] : undefined, [], [], null, []), completo: acabou };
    }
    const elim = c.sistema !== 'rodizio', G = gs.length, F = G === 1 && elim ? 0 : c.final;
    const base = F ? Math.floor(F / G) : 0, extra = F ? F - base * G : 0;
    const M = {}, todos = [];
    const saidas = js => js.filter(j => j.elimina && j.l !== undefined && j.l !== BYE && j.r).sort((a, b) => a.r.seq - b.r.seq);
    const grupos = gs.map((gi, x) => {
      const pre = `G${x}-`, nome = G > 1 ? `Grupo ${LETRAS[x]}` : (elim ? 'Chave' : 'Classificação');
      let defs, cam, seg;
      if (elim) {
        const r = eliminatoria(gi.map(t => ({ t })), pre, { dupla: c.sistema === 'dupla', grandeFinal: !(F && base === 2), terceiro: !F && c.terceiro && gi.length >= 4 });
        defs = r.jogos; cam = r.campeao; seg = r.segundo;
      } else defs = rodizio(gi, pre);
      resolver(defs, res, M);
      const js = defs.map(d => M[d.k]); js.forEach(j => { j.grupo = x; j.fase = nome; }); todos.push(...js);
      const gr = { nome, ids: gi, jogos: js };
      if (elim) {
        const v = s => s && (s.v ? M[s.v].w : M[s.p].l), c1 = v(cam), c2 = v(seg);
        const ex = saidas(js).map(j => j.l).reverse();
        gr.ordem = [c1, ...(seg ? [c2] : []), ...ex].filter(x => x !== undefined && x !== BYE);
        gr.completo = c1 !== undefined && (!seg || c2 !== undefined);
        gr.seq = Object.fromEntries(saidas(js).map(j => [j.l, j.r.seq]));
      } else {
        gr.tabela = tabela(gi, js, c.pts); gr.ordem = gr.tabela.map(t => t.id); gr.completo = js.every(j => j.r);
      }
      return gr;
    });
    const gruposOk = grupos.every(x => x.completo);
    if (!F) {
      const gr = grupos[0];
      if (!elim) { if (gruposOk) gr.ordem.forEach((id, i) => lugar[id] = i + 1); return fim(gruposOk ? gr.ordem[0] : undefined, todos, grupos, null, []); }
      const js = gr.jogos, T = js.find(j => j.lado === 'T'), dec = js.filter(j => j.ult || j.gf || j.extra).filter(j => j.w !== undefined && j.l !== undefined && j.elimina).pop();
      if (dec) { lugar[dec.w] = 1; lugar[dec.l] = 2; }
      if (T && T.w) { lugar[T.w] = 3; lugar[T.l] = 4; }
      saidas(js).filter(j => !(j.ult || j.gf || j.extra)).forEach((j, i) => lugar[j.l] = N - i);
      return fim(dec && dec.w, todos, grupos, null, []);
    }
    /* vagas da fase final */
    const vagas = [];
    for (let p = 0; p < base; p++) grupos.forEach((gr, x) => vagas.push({ g: x, vaga: G > 1 ? `${p + 1}º ${gr.nome}` : `${p + 1}º colocado`, t: gruposOk ? gr.ordem[p] : undefined }));
    if (extra) {
      const cand = grupos.map((gr, x) => ({ g: x, t: gr.ordem[base], l: gr.tabela && gr.tabela[base], s: gr.seq && gr.seq[gr.ordem[base]] })).filter(q => q.t !== undefined)
        .sort((a, b) => elim ? (b.s || 0) - (a.s || 0) : aprov(a.l, b.l));
      for (let i = 0; i < extra; i++) vagas.push({ g: gruposOk ? cand[i].g : -1, vaga: `${i + 1}º melhor ${base + 1}º`, t: gruposOk ? cand[i].t : undefined });
    }
    const pares = []; for (let i = 0; i < F / 2; i++) pares.push([vagas[i], vagas[F - 1 - i]]);
    pares.forEach(p => { // evita reencontro do mesmo grupo na primeira partida
      if (p[0].g !== p[1].g) return;
      const q = pares.find(q => q !== p && q[1].g !== p[0].g && p[1].g !== q[0].g);
      if (q) [p[1], q[1]] = [q[1], p[1]];
    });
    const seq = base === 2 && G >= 4 && !extra ? pares.map((_, i) => i) : ordemSementes(F / 2);
    const srcs = seq.flatMap(i => pares[i]).map(v => v.t !== undefined ? { t: v.t, vaga: v.vaga } : { vaga: v.vaga });
    const fi = eliminatoria(srcs, 'F-', { naOrdem: true, terceiro: c.terceiro });
    resolver(fi.jogos, res, M);
    const js = fi.jogos.map(d => M[d.k]); js.forEach(j => { j.fase = 'Fase final'; }); todos.push(...js);
    const clas = gruposOk ? vagas.map(v => v.t) : [];
    if (gruposOk) {
      let fora;
      if (elim) fora = grupos.flatMap(x => saidas(x.jogos)).filter(j => !clas.includes(j.l)).sort((a, b) => b.r.seq - a.r.seq).map(j => j.l);
      else fora = grupos.flatMap(x => x.tabela.map((t, p) => ({ t, p }))).filter(o => !clas.includes(o.t.id)).sort((a, b) => a.p - b.p || aprov(a.t, b.t)).map(o => o.t.id);
      fora.forEach((id, i) => lugar[id] = F + 1 + i);
    } else if (elim) grupos.flatMap(x => saidas(x.jogos)).sort((a, b) => a.r.seq - b.r.seq).forEach((j, i) => lugar[j.l] = N - i);
    const f = js.find(j => j.ult), T = js.find(j => j.lado === 'T');
    saidas(js).filter(j => !j.ult).forEach((j, i) => lugar[j.l] = F - i);
    if (f.w) { lugar[f.w] = 1; lugar[f.l] = 2; }
    if (T && T.w) { lugar[T.w] = 3; lugar[T.l] = 4; }
    return fim(f.w, todos, grupos, js, clas);
  }
  /* Suspensões: AMARELOS acumulados ou um vermelho deixam o atleta fora do próximo jogo da equipe.
     m: resultado de montar(). fora: atletas (equipe + pessoa) suspensos agora; em: quem cumpriu suspensão em cada jogo já lançado. */
  function suspensos(m) {
    const fora = {}, em = {}, am = {};
    if (m) m.jogos.filter(j => j.r).sort((a, b) => a.r.seq - b.r.seq).forEach(j => {
      em[j.k] = {};
      Object.keys(fora).forEach(k => { if (fora[k].t === j.a || fora[k].t === j.b) { em[j.k][k] = fora[k]; delete fora[k]; } });
      const verm = {}, hoje = {};
      (j.r.ev || []).forEach(v => { const k = v.t + v.m; if (v.tipo === 'amarelo') am[k] = (am[k] || 0) + 1; else if (v.tipo === 'vermelho') verm[k] = true; else return; hoje[k] = v; });
      Object.keys(hoje).forEach(k => { const a = am[k] >= AMARELOS; if (a) am[k] = 0; if (a || verm[k]) fora[k] = { t: hoje[k].t, m: hoje[k].m, por: verm[k] ? 'vermelho' : 'amarelos' }; });
    });
    if (m) Object.keys(fora).forEach(k => { if (m.lugar[fora[k].t]) delete fora[k]; }); // a equipe não joga mais
    return { fora, em };
  }
  const pontosDoLugar = (l, tab, resto) => l <= tab.length ? tab[l - 1] : resto;

  g.Regras = { BYE, LETRAS, FASES, MODALIDADES, ANUAIS, OLIMPIADAS: Object.keys(OLIMPIADAS), chaveDe, semJogos, sistemasDe, SISTEMAS, PONTOS_RANKING, PONTOS_RESTO, AMARELOS, suspensos, embaralhar, sortear, tamanhos, composicao, validar, sugestao, textoClassificacao, montar, pontosDoLugar };
})(window);
