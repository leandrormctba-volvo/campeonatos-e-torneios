/* Relatórios e súmulas da organização, em PDF e em planilha (CSV, que o Excel abre).
   Saem com os dados que a tela já tem. O que só se sabe na quadra fica em branco para preencher à mão. */
(function (g) {
  'use strict';
  const R = g.Regras, DB = g.DB, T = g.T, Pdf = g.Pdf, mod = T.mod, nEq = T.nEq;
  const X = 10, L = 190, FIM = 283, PET = '#0c5868', GELO = '#e3ebed', CINZA = '#50666c', VERM = '#c4262e';
  const br = d => d ? d.split('-').reverse().join('/') : '';
  const agora = () => new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  const ficha = (c, e) => [mod(c).nome, c.categoria, c.porEtapas ? `etapa ${e.n}` : '', br(e.data), c.local].filter(Boolean).join(', ');
  const arquivo = s => DB.norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70);
  const fase = j => j.lado === 'R' ? j.fase : j.rodada;
  const temSumula = c => !!MODELO[c.modalidade];

  async function novo() { const p = new Pdf(); return p.carregar('marca', 'img/marca.png'); }
  function cabeca(p, c, e, titulo) {
    p.imagem('marca', X, 9, 36, 13).texto(titulo, X + L, 13, { t: 13, b: 1, al: 'd', cor: PET }).texto(c.nome, X + L, 18, { t: 10, b: 1, al: 'd', max: 145 }).texto(ficha(c, e), X + L, 22.3, { t: 8, al: 'd', cor: CINZA, max: 145 });
    p.linha(X, 25, X + L, 25, { cor: PET, e: .6 });
    if (c.sim) p.texto('SIMULAÇÃO, SEM VALOR', X + 40, 13, { t: 9, b: 1, cor: VERM });
    return 31;
  }
  function rodapes(p, txt) { const n = p.paginas.length; p.paginas.forEach((x, i) => { p.c = x; p.texto(txt, X, 290, { t: 7, cor: CINZA }).texto(`Página ${i + 1} de ${n}`, X + L, 290, { t: 7, al: 'd', cor: CINZA }); }); }

  /* tabela que quebra de página e repete o cabeçalho. cols: [título, largura, 'c' para centralizar] */
  function tabela(p, y, cols, linhas, nova) {
    const cab = () => { p.caixa(X, y, L, 5.5, { fundo: GELO, borda: false }); let x = X; cols.forEach(([t, w, al]) => { p.texto(t, al ? x + w / 2 : x + 1.2, y + 3.9, { t: 7.5, b: 1, al, max: w - 2 }); x += w; }); y += 5.5; };
    cab();
    linhas.forEach(l => {
      const q = l.map((v, i) => p.quebrar(v, 8.5, 0, cols[i][1] - 2.2).slice(0, cols[i][3] || 2)), h = 1.8 + 3.6 * Math.max(...q.map(z => z.length));
      if (y + h > FIM) { p.nova(); y = nova(); cab(); }
      let x = X; q.forEach((z, i) => { const [, w, al] = cols[i]; z.forEach((s, k) => p.texto(s, al ? x + w / 2 : x + 1.2, y + 3.9 + 3.6 * k, { t: 8.5, al })); x += w; });
      y += h; p.linha(X, y, X + L, y, { cor: '#cddadd', e: .15 });
    });
    return y + 5;
  }
  function secao(p, y, t, nova, minimo) { if (y + (minimo || 20) > FIM) { p.nova(); y = nova(); } p.texto(t, X, y + 3, { t: 11, b: 1, cor: PET }); return y + 5.5; }

  /* ---------- quem está inscrito ---------- */
  const SIT = { ok: 'Confirmado', pend: 'Aguardando', nao: 'Recusou' };
  function atletas(t) {
    return t.membros.filter(m => m.st !== 'nao').map(m => {
      const x = m.pid && DB.pessoa(m.pid), r = x && x.resp && x.resp.id ? x.resp : null, at = r && g.Atestado.situacao(x);
      return { pid: m.pid, nome: DB.nomeMembro(m), mat: r ? r.matricula || '' : '', nasc: br(x && x.nasc), vinculo: !r ? '' : x.dep ? `Dependente de ${DB.curto(r.nome)}` : 'Associado', email: r ? r.email || '' : m.email || '', st: SIT[m.st], atestado: r ? at.nome : '' };
    });
  }
  async function inscritos(c, i) {
    const e = c.etapas[i], p = await novo(), topo = () => cabeca(p, c, e, 'Relatório de inscritos'), porPais = c.evento === 'olimpiadas', eq = mod(c).tipo === 'equipe' || (porPais && mod(c).tipo === 'dupla'); let y = topo();
    const gente = e.equipes.flatMap(atletas), conf = gente.filter(a => a.st === SIT.ok).length;
    p.texto(`${T.unid(c, e.equipes.length)}, ${T.pl(gente.length, 'pessoa', 'pessoas')}, ${T.pl(conf, 'confirmada', 'confirmadas')}.`, X, y, { t: 9 }); y += 6;
    if (eq) e.equipes.forEach(t => {
      const l = atletas(t), rep = DB.pessoa(t.rep);
      y = secao(p, y, t.nome, topo, 32);
      p.texto(`${rep ? `Representante: ${rep.nome}. ` : ''}${T.pl(l.length, 'atleta', 'atletas')}.`, X, y + 2.5, { t: 8, cor: CINZA }); y += 5;
      y = tabela(p, y, [['Nº', 9, 'c'], ['Nome', 58], ['Matrícula', 22], ['Nascimento', 21], ['Vínculo', 38], ['Inscrição', 21], ['Atestado', 21]], l.map((a, k) => [k + 1, a.nome, a.mat, a.nasc, a.vinculo, a.st, a.atestado]), topo);
    });
    else y = tabela(p, y, [['Nº', 11, 'c'], ['Nome', 62], ['Matrícula', 23], ['Nascimento', 21], [porPais ? 'País ou equipe' : 'Vínculo', 47], ['Inscrição', 26]], e.equipes.flatMap((t, k) => atletas(t).map((a, z) => [z ? '' : k + 1, a.nome, a.mat, a.nasc, porPais ? t.pais : a.vinculo, a.st])), topo);
    rodapes(p, `Gerado em ${agora()}. Contém dados pessoais: uso da organização.`); return p;
  }

  /* ---------- resultados ---------- */
  const placar = j => !j.r ? 'x' : `${j.r.a}${j.r.pa !== undefined && j.r.pa !== null ? ` (${j.r.pa})` : ''} x ${j.r.pb !== undefined && j.r.pb !== null ? `(${j.r.pb}) ` : ''}${j.r.b}`;
  const jogosDe = m => m.jogos.filter(j => !j.oculto);
  const nome = (c, e, j, l) => j[l] !== undefined && j[l] !== R.BYE ? nEq(c, e, j[l]) : j['r' + l];
  const gente = a => { const z = DB.pessoa(a.m); return z ? z.nome : 'Atleta'; };
  async function resultados(c, i) {
    const e = c.etapas[i], m = R.montar(e), p = await novo(), topo = () => cabeca(p, c, e, 'Relatório de resultados'), pc = mod(c).placar; let y = topo();
    const js = jogosDe(m), feitos = js.filter(j => j.r).length;
    const pod = m.ordem.filter(id => m.lugar[id] <= 3 && m.campeao);
    if (pod.length) { y = secao(p, y, 'Pódio', topo); pod.forEach(id => { p.texto(`${m.lugar[id]}º lugar: ${nEq(c, e, id)}`, X, y + 3, { t: 10, b: m.lugar[id] === 1 }); y += 5; }); y += 3; }
    if (js.length) {
      y = secao(p, y, 'Jogos', topo); p.texto(`${feitos} de ${T.pl(js.length, 'jogo', 'jogos')} com resultado.`, X, y + 2.5, { t: 8, cor: CINZA }); y += 5;
      if (pc === 'vencedor') y = tabela(p, y, [['Jogo', 11, 'c'], ['Fase', 35], ['', 48], ['', 48], ['Vencedor', 48]], js.map(j => [j.n, fase(j), nome(c, e, j, 'a'), nome(c, e, j, 'b'), j.w ? nEq(c, e, j.w) : '']), topo);
      else y = tabela(p, y, [['Jogo', 11, 'c'], ['Fase', 44], ['Data e hora', 27], ['', 42], ['Placar', 24, 'c'], ['', 42]], js.map(j => [j.n, fase(j), j.info ? [br(j.info.data), j.info.hora].filter(Boolean).join(' ') : '', nome(c, e, j, 'a'), placar(j), nome(c, e, j, 'b')]), topo);
    }
    if (e.cfg.sistema === 'rodizio') m.grupos.forEach(x => {
      y = secao(p, y, m.grupos.length > 1 ? `Classificação, ${x.nome.toLowerCase().replace(/ (\w)$/, (_, l) => ' ' + l.toUpperCase())}` : 'Classificação', topo, 30);
      const [mar, sof] = pc === 'sets' || pc === 'vencedor' ? ['Ganhos', 'Perdidos'] : ['Marcados', 'Sofridos'];
      y = tabela(p, y, [['', 10, 'c'], ['Equipe', 52], ['Pontos', 15, 'c'], ['Jogos', 14, 'c'], ['Vitórias', 16, 'c'], ['Empates', 16, 'c'], ['Derrotas', 17, 'c'], [mar, 18, 'c'], [sof, 18, 'c'], ['Saldo', 14, 'c']], x.tabela.map((t, k) => [k + 1, nEq(c, e, t.id), t.P, t.J, t.V, t.E, t.D, t.GP, t.GC, t.SG]), topo);
    });
    if (m.ordem.length) { y = secao(p, y, 'Colocação', topo); y = tabela(p, y, [['Lugar', 18, 'c'], [T.unid(c, 2).replace(/^2 (.)/, (_, l) => l.toUpperCase()), c.porEtapas ? 142 : 172], ...(c.porEtapas ? [['Pontos no ranking', 30, 'c']] : [])], m.ordem.map(id => [m.lugar[id] + 'º', nEq(c, e, id), ...(c.porEtapas ? [R.pontosDoLugar(m.lugar[id], c.ranking, c.resto)] : [])]), topo); }
    const n = DB.numeros(e), k = { pontos: 'ponto', sets: 'destaque' }[pc] || 'gol', gol = n.atletas.filter(a => a[k]).sort((a, b) => b[k] - a[k]), car = n.atletas.filter(a => a.amarelo || a.vermelho).sort((a, b) => b.vermelho - a.vermelho || b.amarelo - a.amarelo), sus = T.suspensos(c, m).fora;
    if (gol.length) { y = secao(p, y, { gol: 'Artilharia', ponto: 'Cestinhas', destaque: 'Destaques' }[k], topo); y = tabela(p, y, [['Atleta', 85], ['Equipe', 75], [{ gol: 'Gols', ponto: 'Pontos', destaque: 'Vezes' }[k], 30, 'c']], gol.map(a => [gente(a), nEq(c, e, a.t), a[k]]), topo); }
    if (car.length) { y = secao(p, y, 'Cartões', topo); y = tabela(p, y, [['Atleta', 70], ['Equipe', 55], ['Amarelos', 18, 'c'], ['Vermelhos', 18, 'c'], ['Situação', 29]], car.map(a => [gente(a), nEq(c, e, a.t), a.amarelo || '', a.vermelho || '', sus[a.t + a.m] ? 'Suspenso' : '']), topo); }
    if (c.porEtapas && !c.sim) { const l = DB.ranking(c); if (l.length) { y = secao(p, y, 'Ranking geral do torneio', topo); y = tabela(p, y, [['Posição', 20, 'c'], ['Jogador', 110], ['Títulos', 30, 'c'], ['Pontos', 30, 'c']], l.map(a => [a.pos + 'º', a.nome, a.tit || '', a.total]), topo); } }
    rodapes(p, `Gerado em ${agora()}.`); return p;
  }

  /* ---------- planilhas ---------- */
  const csv = l => '\ufeff' + l.map(x => x.map(v => { v = String(v === null || v === undefined ? '' : v); if (/^[=+\-@\t]/.test(v) && !/^-?\d+$/.test(v)) v = "'" + v; return /[;"\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; }).join(';')).join('\r\n');
  function planInscritos(c, i) {
    const t = { equipe: 'Equipe', dupla: 'Dupla', individual: 'Inscrição' }[mod(c).tipo];
    return csv([[t, 'Nome', 'Matrícula', 'Nascimento', 'Vínculo', 'E-mail', 'Inscrição confirmada', 'Atestado'], ...c.etapas[i].equipes.flatMap((x, k) => atletas(x).map(a => [mod(c).tipo === 'equipe' || x.pais ? x.nome : k + 1, a.nome, a.mat, a.nasc, a.vinculo, a.email, a.st, a.atestado]))]);
  }
  function planResultados(c, i) {
    const e = c.etapas[i], m = R.montar(e), js = jogosDe(m), v = mod(c).placar === 'vencedor';
    const col = [['Colocação', mod(c).tipo === 'equipe' ? 'Equipe' : mod(c).tipo === 'dupla' ? 'Dupla' : 'Jogador', ...(c.porEtapas ? ['Pontos no ranking'] : [])], ...m.ordem.map(id => [m.lugar[id], nEq(c, e, id), ...(c.porEtapas ? [R.pontosDoLugar(m.lugar[id], c.ranking, c.resto)] : [])])];
    if (!js.length) return csv(col);
    const jg = [['Jogo', 'Fase', 'Data', 'Hora', 'Local', 'Lado A', ...(v ? [] : ['Placar A', 'Placar B']), 'Lado B', ...(mod(c).placar === 'gols' ? ['Pênaltis A', 'Pênaltis B'] : []), 'Vencedor'],
      ...js.map(j => { const f = j.info || {}, r = j.r || {}; return [j.n, fase(j), br(f.data), f.hora, f.local, nome(c, e, j, 'a'), ...(v ? [] : [r.a, r.b]), nome(c, e, j, 'b'), ...(mod(c).placar === 'gols' ? [r.pa, r.pb] : []), j.r ? j.w ? nEq(c, e, j.w) : 'Empate' : '']; })];
    return csv(m.ordem.length ? [...jg, [], ...col] : jg);
  }

  /* ---------- súmulas ---------- */
  /* quadro com título pequeno e, quando já se sabe, o valor */
  const q = (p, x, y, w, h, t, v, o) => { p.caixa(x, y, w, h).texto(t, x + 1, y + 2.6, { t: 5.5, cor: CINZA, max: w - 2 }); if (v !== undefined && v !== '' && v !== null) p.texto(v, o && o.al ? x + w / 2 : x + 1.2, y + h - 1.6, { t: 9, b: 1, max: w - 2.4, ...o }); };
  const faixa = (p, x, y, w, t, o) => { p.caixa(x, y, w, 5, { fundo: PET, cor: PET }).texto(t, o ? x + w / 2 : x + 1.5, y + 3.6, { t: 8, b: 1, cor: '#ffffff', max: w - 3, al: o }); };
  const casas = (p, x, y, w, h, n, v) => { for (let k = 0; k < n; k++) { p.caixa(x + k * w, y, w, h); if (v) p.texto(v(k), x + k * w + w / 2, y + h / 2 + 1, { t: 6.5, al: 'c', cor: CINZA }); } };

  /* quem está suspenso neste jogo: o que já cumpriu, ou o próximo jogo da equipe */
  function foraDoJogo(c, m, j) {
    const s = T.suspensos(c, m); if (j.r) return s.em[j.k] || {};
    const prox = t => m.jogos.find(x => !x.oculto && x.pronto && !x.r && (x.a === t || x.b === t));
    return Object.fromEntries(Object.entries(s.fora).filter(([, v]) => prox(v.t) === j));
  }
  function dadosJogo(c, i, j, m) {
    const e = c.etapas[i], fora = foraDoJogo(c, m, j), conta = (t, pid, k) => j.r ? (j.r.ev || []).filter(v => v.t === t && v.m === pid && v.tipo === k).reduce((s, v) => s + (v.q || 1), 0) : 0;
    const lado = l => { const t = DB.equipe(e, j[l]); return { nome: nEq(c, e, j[l]), at: atletas(t).filter(a => a.st === SIT.ok).sort((a, b) => a.nome.localeCompare(b.nome)).map(a => ({ ...a, fora: !!fora[j[l] + a.pid], gol: conta(j[l], a.pid, 'gol'), ponto: conta(j[l], a.pid, 'ponto'), am: conta(j[l], a.pid, 'amarelo'), vm: conta(j[l], a.pid, 'vermelho') })) }; };
    return { e, j, r: j.r, A: lado('a'), B: lado('b'), inf: j.info || {} };
  }
  function topoSumula(p, c, d) {
    const { j, inf } = d; let y = cabeca(p, c, d.e, `Súmula do jogo ${j.n}`) - 3;
    q(p, X, y, 62, 8, 'Fase', fase(j), { t: 8.5 }); q(p, X + 62, y, 26, 8, 'Data', br(inf.data || d.e.data)); q(p, X + 88, y, 18, 8, 'Hora marcada', inf.hora); q(p, X + 106, y, 17, 8, 'Início'); q(p, X + 123, y, 17, 8, 'Término'); q(p, X + 140, y, 50, 8, 'Local', inf.local || c.local, { t: 8 });
    return y + 10;
  }
  function placarSumula(p, c, d, y, partes, rotulo) {
    const w = 11, mw = partes.length * w, n = (L - mw - 16) / 2, r = d.r, v = mod(c).placar;
    faixa(p, X, y, n, `A   ${d.A.nome}`); faixa(p, X + L - n, y, n, `B   ${d.B.nome}`);
    p.caixa(X, y + 5, n, 11); p.caixa(X + L - n, y + 5, n, 11); p.texto(rotulo, X + n - 2, y + 8, { t: 5.5, al: 'd', cor: CINZA }).texto(rotulo, X + L - n + 2, y + 8, { t: 5.5, cor: CINZA });
    if (r) p.texto(r.a, X + n - 4, y + 14.6, { t: 17, b: 1, al: 'd' }).texto(r.b, X + L - n + 4, y + 14.6, { t: 17, b: 1 });
    const mx = X + n + 1; partes.forEach((t, k) => { p.caixa(mx + k * w + 7, y, w, 5, { fundo: GELO }).texto(t, mx + k * w + 7 + w / 2, y + 3.4, { t: 5.8, al: 'c', max: w - .6 }); p.caixa(mx + k * w + 7, y + 5, w, 5.5).caixa(mx + k * w + 7, y + 10.5, w, 5.5); });
    p.texto('A', mx + 3.5, y + 9, { t: 8, b: 1, al: 'c' }).texto('B', mx + 3.5, y + 14.5, { t: 8, b: 1, al: 'c' });
    if (r && v === 'gols' && r.pa !== undefined && r.pa !== null) { const k = partes.indexOf('Pênaltis'); if (k >= 0) p.texto(r.pa, mx + k * w + 7 + w / 2, y + 9.1, { t: 9, b: 1, al: 'c' }).texto(r.pb, mx + k * w + 7 + w / 2, y + 14.6, { t: 9, b: 1, al: 'c' }); }
    return y + 18;
  }
  /* relação de atletas de uma equipe. cols: [título, largura, valor(atleta)] depois do nome */
  function relacao(p, x, y, w, d, n, h, cols) {
    const fixo = cols.reduce((s, z) => s + z[1], 0), nm = w - 8 - fixo;
    faixa(p, x, y, w, d.nome); y += 5; p.caixa(x, y, 8, 4.5, { fundo: GELO }).texto('Nº', x + 4, y + 3.2, { t: 6, b: 1, al: 'c' }).caixa(x + 8, y, nm, 4.5, { fundo: GELO }).texto('Atleta', x + 9, y + 3.2, { t: 6, b: 1 });
    let cx = x + 8 + nm; cols.forEach(([t, cw]) => { p.caixa(cx, y, cw, 4.5, { fundo: GELO }).texto(t, cx + cw / 2, y + 3.2, { t: 6, b: 1, al: 'c', max: cw - .4 }); cx += cw; }); y += 4.5;
    for (let k = 0; k < n; k++) {
      const a = d.at[k]; p.caixa(x, y, 8, h, a && a.fora ? { fundo: GELO } : {}).caixa(x + 8, y, nm, h, a && a.fora ? { fundo: GELO } : {});
      if (a) p.texto(a.fora ? `${DB.curto(a.nome)} (SUSPENSO)` : a.nome, x + 9, y + h / 2 + 1.1, { t: Math.min(8, h * 1.65), max: nm - 2, cor: a.fora ? VERM : undefined });
      cx = x + 8 + nm; cols.forEach(([, cw, v]) => { p.caixa(cx, y, cw, h, a && a.fora ? { fundo: GELO } : {}); const z = a && v && v(a); if (z) p.texto(z, cx + cw / 2, y + h / 2 + 1.1, { t: Math.min(8, h * 1.6), al: 'c', max: cw - .6 }); cx += cw; }); y += h;
    }
    return y;
  }
  function assinaturas(p, y, l) { const w = L / l.length; l.forEach((t, k) => { p.linha(X + k * w + 2, y, X + (k + 1) * w - 2, y, { e: .25 }).texto(t, X + k * w + w / 2, y + 3.2, { t: 6.5, al: 'c', cor: CINZA, max: w - 3 }); }); return y + 6; }
  function ocorrencias(p, y, ate) { p.caixa(X, y, L, ate - y).texto('Ocorrências e relatório do árbitro', X + 1, y + 2.8, { t: 6, cor: CINZA }); for (let k = y + 9; k < ate - 2; k += 6) p.linha(X + 2, k, X + L - 2, k, { cor: '#9fb4b9', e: .15 }); return ate; }
  const nums = (a, b, n) => Math.min(n, Math.max(a, b.A.at.length, b.B.at.length));

  function futebol(p, c, d) {
    const k = c.modalidade, sal = k === 'futsal', cam = k === 'campo' || k === 'futebol' || k === 'futebolf', meia = L / 2 - 1, xb = X + L / 2 + 1, r = d.r; let y = topoSumula(p, c, d);
    y = placarSumula(p, c, d, y, ['1º tempo', '2º tempo', 'Prorrog.', 'Pênaltis'], 'RESULTADO FINAL');
    (cam ? ['Árbitro', 'Assistente 1', 'Assistente 2', 'Quarto árbitro'] : ['Árbitro principal', sal ? 'Segundo árbitro' : 'Árbitro auxiliar', 'Anotador', 'Cronometrista']).forEach((t, z) => q(p, X + z * L / 4, y, L / 4, 8, t)); y += 10;
    const n = nums(cam ? 22 : sal ? 14 : 15, d, 40), h = Math.max(2.9, Math.min(5.4, (cam ? 101 : 82) / n));
    const cols = [['Matrícula', 17, a => a.mat], ['Gols', 9, a => r && a.gol], ['CA', 7, a => r && (a.am > 1 ? a.am : a.am && 'X')], ['CV', 7, a => r && a.vm && 'X']];
    const y0 = y; y = relacao(p, X, y0, meia, d.A, n, h, cols); relacao(p, xb, y0, meia, d.B, n, h, cols); y += 1;
    [X, xb].forEach(x => { q(p, x, y, meia / 2, 7, 'Técnico'); q(p, x + meia / 2, y, meia / 2, 7, 'Auxiliar ou atendente'); }); y += 9;
    [X, xb].forEach(x => { // gols em ordem
      p.caixa(x, y, 13, 10, { fundo: GELO }).texto('Gols', x + 1, y + 3, { t: 6, b: 1 }).texto('Camisa', x + 1, y + 6.2, { t: 5.5 }).texto('Minuto', x + 1, y + 9, { t: 5.5 });
      casas(p, x + 13, y, (meia - 13) / 10, 5, 10); casas(p, x + 13, y + 5, (meia - 13) / 10, 5, 10);
    }); y += 12;
    if (cam) { [X, xb].forEach(x => { p.caixa(x, y, 13, 12, { fundo: GELO }).texto('Trocas', x + 1, y + 3, { t: 6, b: 1 }).texto('Sai', x + 1, y + 6, { t: 5.5 }).texto('Entra', x + 1, y + 8.6, { t: 5.5 }).texto('Minuto', x + 1, y + 11.2, { t: 5.5 }); [0, 4, 8].forEach(z => casas(p, x + 13, y + z, (meia - 13) / 7, 4, 7)); }); y += 14; }
    else {
      const f = sal ? 5 : 10; [X, xb].forEach(x => ['1º tempo', '2º tempo'].forEach((t, z) => {
        const yy = y + z * 6; p.texto(t, x, yy + 3.6, { t: 6.5, b: 1 }).texto('Faltas acumuladas', x + 11, yy + 3.6, { t: 5.5, cor: CINZA }); casas(p, x + 29, yy, 4.4, 5, f, v => v + 1);
        p.texto('Tempo', x + meia - 12, yy + 3.6, { t: 5.5, cor: CINZA }).caixa(x + meia - 5, yy, 5, 5);
      })); y += 14;
    }
    ocorrencias(p, y, 262); y = assinaturas(p, 271, ['Capitão A', 'Técnico A', 'Capitão B', 'Técnico B']);
    assinaturas(p, 281, [cam ? 'Árbitro' : 'Árbitro principal', cam ? 'Quarto árbitro' : 'Anotador', 'Representante da organização']);
  }

  function volei(p, c, d) {
    const meia = L / 2 - 1, xb = X + L / 2 + 1, r = d.r, SETS = 5; let y = topoSumula(p, c, d);
    y = placarSumula(p, c, d, y, ['1º set', '2º set', '3º set', '4º set', '5º set'], 'SETS VENCIDOS');
    ['1º árbitro', '2º árbitro', 'Apontador', 'Juízes de linha'].forEach((t, z) => q(p, X + z * L / 4, y, L / 4, 8, t)); y += 10;
    const n = nums(14, d, 24), h = Math.min(5.6, 80 / n), cols = [['Matrícula', 17, a => a.mat], ['Cap.', 8], ['Líb.', 8], ['CA', 7, a => r && a.am && 'X'], ['CV', 7, a => r && a.vm && 'X']], y0 = y;
    y = relacao(p, X, y0, meia, d.A, n, h, cols); relacao(p, xb, y0, meia, d.B, n, h, cols); y += 1;
    [X, xb].forEach(x => { q(p, x, y, meia / 2, 7, 'Técnico'); q(p, x + meia / 2, y, meia / 2, 7, 'Assistente'); }); y += 10;
    /* resultado por set */
    faixa(p, X, y, L, 'Resultado'); y += 5;
    const cw = [22, 22, 22, 22, 14, 22, 22, 22, 22]; let x = X; ['Tempos A', 'Trocas A', 'Venceu A', 'Pontos A', 'Set', 'Pontos B', 'Venceu B', 'Trocas B', 'Tempos B'].forEach((t, k) => { p.caixa(x, y, cw[k], 4.5, { fundo: GELO }).texto(t, x + cw[k] / 2, y + 3.2, { t: 6, b: 1, al: 'c' }); x += cw[k]; }); y += 4.5;
    for (let s = 1; s <= SETS + 1; s++) { x = X; cw.forEach((w, k) => { p.caixa(x, y, w, 5.6); if (k === 4) p.texto(s > SETS ? 'Total' : s, x + w / 2, y + 3.9, { t: 8, b: 1, al: 'c' }); if (r && s > SETS && (k === 2 || k === 6)) p.texto(k === 2 ? r.a : r.b, x + w / 2, y + 4, { t: 9, b: 1, al: 'c' }); x += w; }); y += 5.6; }
    y += 1.5; q(p, X, y, 95, 8, 'Equipe vencedora', r ? d.j.w === d.j.a ? d.A.nome : d.B.nome : ''); q(p, X + 95, y, 35, 8, 'Placar em sets', r ? `${r.a} x ${r.b}` : '', { al: 'c' }); q(p, X + 130, y, 60, 8, 'Duração total'); y += 10;
    /* sanções */
    faixa(p, X, y, L, 'Sanções'); y += 5; ['Advertência', 'Penalidade', 'Expulsão', 'Desqualificação', 'Equipe', 'Set', 'Placar'].forEach((t, k) => { const w = L / 7; p.caixa(X + k * w, y, w, 4.5, { fundo: GELO }).texto(t, X + k * w + w / 2, y + 3.2, { t: 6, b: 1, al: 'c' }); for (let z = 0; z < 3; z++) p.caixa(X + k * w, y + 4.5 + z * 5, w, 5); }); y += 21.5;
    ocorrencias(p, y, 262); assinaturas(p, 271, ['Capitão A', 'Técnico A', 'Capitão B', 'Técnico B']); assinaturas(p, 281, ['1º árbitro', '2º árbitro', 'Apontador', 'Representante da organização']);
    /* verso: andamento de cada set */
    p.nova(); y = cabeca(p, c, d.e, `Súmula do jogo ${d.j.n}, andamento dos sets`) - 2;
    for (let s = 1; s <= SETS; s++) {
      faixa(p, X, y, L, `${s}º set${s === SETS ? ' (decisivo)' : ''}`); p.texto('Início ____:____     Término ____:____', X + L - 2, y + 3.6, { t: 7, al: 'd', cor: '#ffffff' }); y += 5;
      [[X, d.A, 'A'], [xb, d.B, 'B']].forEach(([x1, t, l]) => {
        p.texto(`${l}   ${t.nome}`, x1 + 1, y + 4, { t: 7.5, b: 1, max: 60 }).texto('Saque   [   ]     Recepção   [   ]', x1 + meia, y + 4, { t: 6.5, al: 'd' });
        const lb = 20, w = (meia - lb - 14) / 6; let yy = y + 5.5;
        p.caixa(x1, yy, lb, 4, { fundo: GELO }); casas(p, x1 + lb, yy, w, 4, 6, v => ['I', 'II', 'III', 'IV', 'V', 'VI'][v]); yy += 4;
        ['Formação inicial', 'Substituto', 'Placar'].forEach(z => { p.caixa(x1, yy, lb, 5, { fundo: GELO }).texto(z, x1 + 1, yy + 3.4, { t: 6 }); casas(p, x1 + lb, yy, w, 5, 6); yy += 5; });
        p.texto('Tempos', x1 + meia - 6, y + 8.4, { t: 5.5, al: 'c', cor: CINZA }).caixa(x1 + meia - 12, y + 9.5, 12, 7).caixa(x1 + meia - 12, y + 16.5, 12, 8);
        casas(p, x1, yy + 1.5, meia / 18, 4.6, 18, v => v + 1); casas(p, x1, yy + 6.1, meia / 18, 4.6, 18, v => v + 19);
      }); y += 42.5;
    }
    p.texto('Risque os pontos conforme forem marcados. Em melhor de 3 sets, o decisivo é o 3º, e a troca de quadra é no 8º ponto.', X, y + 2, { t: 7, cor: CINZA });
  }

  function basquete(p, c, d) {
    const meia = L / 2 - 1, xb = X + L / 2 + 1, r = d.r; let y = topoSumula(p, c, d);
    y = placarSumula(p, c, d, y, ['1º quarto', '2º quarto', '3º quarto', '4º quarto', 'Prorrog.'], 'RESULTADO FINAL');
    ['Crew chief (árbitro principal)', 'Fiscal 1', 'Fiscal 2', 'Comissário'].forEach((t, z) => q(p, X + z * L / 4, y, L / 4, 8, t.replace('Crew chief (árbitro principal)', 'Árbitro principal'))); y += 10;
    const f = k => [String(k), 5.2], n = nums(12, d, 24), h = Math.min(7, 92 / n), cols = [['Matrícula', 15, a => a.mat], ['Entrou', 8], f(1), f(2), f(3), f(4), f(5), ['Pontos', 10, a => r && a.ponto]], y0 = y;
    p.texto('Colunas 1 a 5: faltas pessoais de cada atleta.', X, y + 1, { t: 6.5, cor: CINZA });
    y = relacao(p, X, y0 + 2.5, meia, d.A, n, h, cols); relacao(p, xb, y0 + 2.5, meia, d.B, n, h, cols); y += 1;
    [X, xb].forEach(x => { [['Técnico', 0], ['Assistente', 7]].forEach(([t, z]) => { q(p, x, y + z, meia - 15.6, 7, t); casas(p, x + meia - 15.6, y + z, 5.2, 7, 3); }); }); y += 17;
    [X, xb].forEach(x => {
      p.texto('Faltas da equipe', x, y + 3, { t: 7.5, b: 1 }).texto('Tempos pedidos', x + 62, y + 3, { t: 7.5, b: 1 });
      [0, 1, 2, 3].forEach(k => { const cx = x + (k % 2) * 30, cy = y + 5 + (k > 1 ? 7 : 0); p.texto(`${k + 1}º q.`, cx, cy + 3.6, { t: 6.5 }); casas(p, cx + 7, cy, 5, 5, 4, v => v + 1); });
      [['1ª metade', 2], ['2ª metade', 3], ['Prorrog.', 3]].forEach(([t, z], k) => { p.texto(t, x + 62, y + 8 + k * 6, { t: 6.5 }); casas(p, x + 75, y + 4.6 + k * 6, 5, 5, z); });
    }); y += 25;
    q(p, X, y, 130, 8, 'Equipe vencedora', r ? d.j.w === d.j.a ? d.A.nome : d.B.nome : ''); q(p, X + 130, y, 60, 8, 'Placar final', r ? `${r.a} x ${r.b}` : '', { al: 'c' }); y += 10;
    ocorrencias(p, y, 262); assinaturas(p, 271, ['Capitão A', 'Técnico A', 'Capitão B', 'Técnico B']); assinaturas(p, 281, ['Árbitro principal', 'Apontador', 'Cronometrista', 'Operador dos 24 segundos', 'Representante']);
    /* verso: contagem progressiva */
    p.nova(); y = cabeca(p, c, d.e, `Súmula do jogo ${d.j.n}, contagem progressiva`);
    p.texto(`A: ${d.A.nome}     B: ${d.B.nome}`, X, y, { t: 9, b: 1, max: L }).texto('Na coluna em branco, anote a camisa de quem marcou. Risque o total alcançado.', X, y + 5, { t: 7.5, cor: CINZA }); y += 8;
    const bw = L / 4 - 2, cw = bw / 4; for (let b = 0; b < 4; b++) { const x = X + b * (L / 4) + 1; ['', 'A', 'B', ''].forEach((t, k) => { p.caixa(x + k * cw, y, cw, 5, { fundo: GELO }).texto(t, x + k * cw + cw / 2, y + 3.6, { t: 7.5, b: 1, al: 'c' }); for (let z = 0; z < 40; z++) { p.caixa(x + k * cw, y + 5 + z * 5.8, cw, 5.8); if (t) p.texto(b * 40 + z + 1, x + k * cw + cw / 2, y + 9 + z * 5.8, { t: 7.5, al: 'c' }); } }); }
  }
  const MODELO = { campo: futebol, futebol, futebolf: futebol, fut7: futebol, fut7l: futebol, futsal: futebol, volei, basquete };
  /* ks: chaves dos jogos; sem elas, todos os que já têm as duas equipes */
  async function sumulas(c, i, ks) {
    const m = R.montar(c.etapas[i]), js = jogosDe(m).filter(j => j.pronto && (!ks || ks.includes(j.k)));
    if (!js.length) throw new DB.Erro('Ainda não há jogo com as duas equipes definidas.');
    const p = await novo(); js.forEach((j, k) => { if (k) p.nova(); MODELO[c.modalidade](p, c, dadosJogo(c, i, j, m)); });
    rodapes(p, `${c.nome}. Gerado em ${agora()}.`); return { p, js };
  }

  /* ---------- atestados: quem entregou, quem falta e a situação ---------- */
  const ORDEM = ['falta', 'conferir', 'vencido', 'inapto', 'recusado', 'restricao', 'apto'].map(k => g.Atestado.SIT[k][0]);
  function linhaAt(pid, nome, mais) {
    const x = pid && DB.pessoa(pid), r = x && x.resp && x.resp.id ? x.resp : null, at = r && g.Atestado.situacao(x);
    return { nome, mat: r ? r.matricula || '' : '', vinculo: !r ? 'Sem cadastro' : x.dep ? `Dependente de ${DB.curto(r.nome)}` : 'Associado', s: at ? at.nome : 'Não enviado', em: at ? br(at.emissao) : '', ate: at ? br(at.ate) : '', mais };
  }
  /* de um torneio, ou de 'olimpiadas' (todas as modalidades), ou de todos os cadastrados */
  function atestadosDe(c, i, de) {
    if (c) return c.etapas[i].equipes.flatMap(t => t.membros.filter(m => m.st !== 'nao').map(m => linhaAt(m.pid, DB.nomeMembro(m), mod(c).tipo === 'equipe' || t.pais ? t.nome : '')))
      .sort((a, b) => a.mais.localeCompare(b.mais, 'pt', { numeric: true }) || a.nome.localeCompare(b.nome));
    const onde = {};
    (de ? DB.doEvento(de) : DB.s.camps).forEach(k => k.etapas.forEach(e => e.equipes.forEach(t => t.membros.forEach(m => { if (m.st !== 'nao' && m.pid) (onde[m.pid] = onde[m.pid] || new Set()).add(de ? `${mod(k).nome}${t.pais ? ` (${t.pais})` : ''}` : k.nome); }))));
    const ids = de ? Object.keys(onde) : DB.s.usuarios.filter(u => DB.joga(u) && DB.liberado(u)).flatMap(u => DB.meusPids(u));
    return ids.filter(p => DB.pessoa(p)).map(p => linhaAt(p, DB.pessoa(p).nome, [...(onde[p] || [])].join(', '))).sort((a, b) => a.nome.localeCompare(b.nome));
  }
  const colMais = (c, de) => c ? (mod(c).tipo === 'equipe' || c.evento === 'olimpiadas' ? 'Equipe' : '') : de ? 'Modalidades' : 'Torneios';
  async function atestados(c, i, de) {
    const l = atestadosDe(c, i, de), p = await novo(), tit = 'Relatório de atestados', cm = colMais(c, de);
    const topo = c ? () => cabeca(p, c, c.etapas[i], tit) : () => { p.imagem('marca', X, 9, 36, 13).texto(tit, X + L, 13, { t: 13, b: 1, al: 'd', cor: PET }).texto(de ? 'Olimpíadas Empresariais' : 'Todos os cadastrados', X + L, 18, { t: 10, b: 1, al: 'd' }); p.linha(X, 25, X + L, 25, { cor: PET, e: .6 }); return 31; };
    let y = topo();
    ORDEM.forEach((s, k) => { const x = X + k * L / ORDEM.length; p.caixa(x, y, L / ORDEM.length - 1.5, 12, { fundo: GELO, borda: false }).texto(l.filter(a => a.s === s).length, x + 1.5, y + 6, { t: 13, b: 1, cor: PET }).texto(s, x + 1.5, y + 10, { t: 7 }); }); y += 16;
    y = tabela(p, y, [['Nº', 10, 'c'], ['Nome', cm ? 40 : 62], ['Matrícula', cm ? 18 : 22], ['Vínculo', cm ? 28 : 34], ...(cm ? [[cm, 32, '', 8]] : []), ['Situação', cm ? 24 : 24], ['Data', 19], ['Vale até', 19]], l.map((a, k) => [k + 1, a.nome, a.mat, a.vinculo, ...(cm ? [a.mais] : []), a.s, a.em, a.ate]), topo);
    rodapes(p, `Gerado em ${agora()}. Contém dados pessoais: uso da organização.`); return p;
  }
  function planAtestados(c, i, de) { const cm = colMais(c, de); return csv([['Nome', 'Matrícula', 'Vínculo', ...(cm ? [cm] : []), 'Situação do atestado', 'Data do atestado', 'Vale até'], ...atestadosDe(c, i, de).map(a => [a.nome, a.mat, a.vinculo, ...(cm ? [a.mais] : []), a.s, a.em, a.ate])]); }
  async function quadroOli(ano) {
    const q = g.Olimpiadas.contas('', ano), p = await novo(), topo = () => { p.imagem('marca', X, 9, 36, 13).texto('Quadro das Olimpíadas Empresariais', X + L, 13, { t: 13, b: 1, al: 'd', cor: PET }).texto(ano || '', X + L, 18, { t: 10, b: 1, al: 'd' }); p.linha(X, 25, X + L, 25, { cor: PET, e: .6 }); return 31; };
    let y = secao(p, topo(), 'Medalhas', topo);
    y = tabela(p, y, [['', 12, 'c'], ['País', 98], ['Ouro', 20, 'c'], ['Prata', 20, 'c'], ['Bronze', 20, 'c'], ['Total', 20, 'c']], q.medalhas.map(x => [x.pos + 'º', x.pais, ...x.med, x.med[0] + x.med[1] + x.med[2]]), topo);
    y = secao(p, y, 'Pontuação geral', topo); y = tabela(p, y, [['', 12, 'c'], ['País', 148], ['Pontos', 30, 'c']], q.pontos.map(x => [x.pos + 'º', x.pais, x.p]), topo);
    R.OLIMPIADAS.forEach(k => { const z = g.Olimpiadas.contas(k, ano); if (!z.provas.length) return; y = secao(p, y, R.MODALIDADES[k].nome, topo, 30); y = tabela(p, y, [['', 12, 'c'], ['País', 68], ['Ouro', 20, 'c'], ['Prata', 20, 'c'], ['Bronze', 20, 'c'], ['Pontos', 50, 'c']], z.pontos.map(x => [x.pos + 'º', x.pais, ...x.med.map(n => n || ''), x.p]), topo); });
    rodapes(p, `Gerado em ${agora()}. Considera os torneios terminados.`); return p;
  }
  async function baixarAtestados(de, r) {
    if (r === 'quadro') return Pdf.baixar(await (await quadroOli(de)).bytes('quadro-olimpiadas'), `quadro-olimpiadas-${de}.pdf`, 'application/pdf');
    const n = `atestados-${de || 'cadastrados'}`;
    return r === 'atestados-x' ? Pdf.baixar(planAtestados(null, 0, de), `${n}.csv`, 'text/csv;charset=utf-8') : Pdf.baixar(await (await atestados(null, 0, de)).bytes(n), `${n}.pdf`, 'application/pdf');
  }

  /* ---------- tela ---------- */
  const { h } = T;
  function quadro(c, i, m) {
    const d = h`data-c="${c.id}" data-i="${i}"`, b = (t, r, cl) => h`<button class="b ${cl || 'claro'} mini" data-ac="baixar" data-r="${r}" ${d}>${t}</button>`, n = c.etapas[i].equipes.length;
    if (!n) return '';
    const linha = (t, s, ...bs) => h`<li><div class="quebra"><span><b>${t}</b><small>${s}</small></span>${bs}</div></li>`;
    return h`<section class="bloco"><h2>Relatórios</h2><ul class="lista">
      ${linha({ equipe: 'Equipes inscritas', dupla: 'Duplas inscritas', individual: 'Jogadores inscritos' }[mod(c).tipo], 'Nomes, matrículas e confirmações.', b('PDF', 'inscritos'), b('Excel', 'inscritos-x'))}
      ${linha('Atestados', 'Quem entregou, quem falta e a situação de cada um.', b('PDF', 'atestados'), b('Excel', 'atestados-x'))}
      ${m ? linha('Resultados', temSumula(c) ? 'Placares, classificação, gols e cartões.' : 'Jogos e colocação.', b('PDF', 'resultados'), b('Excel', 'resultados-x')) : ''}
      ${m && temSumula(c) ? linha('Súmulas dos jogos', 'Uma por jogo. Antes do jogo sai em branco para preencher; depois, com placar, gols e cartões.', b('Baixar todas', 'sumulas')) : ''}</ul></section>`;
  }
  async function baixar(c, i, r, k) {
    const e = c.etapas[i], nm = arquivo(`${c.sim ? 'simulacao ' : ''}${c.nome}${c.porEtapas ? ` etapa ${e.n}` : ''}`), salvaPdf = async (p, n) => Pdf.baixar(await p.bytes(n), `${n}.pdf`, 'application/pdf'), salvaCsv = (t, n) => Pdf.baixar(t, `${n}.csv`, 'text/csv;charset=utf-8');
    if (r === 'inscritos') return salvaPdf(await inscritos(c, i), `inscritos-${nm}`);
    if (r === 'inscritos-x') return salvaCsv(planInscritos(c, i), `inscritos-${nm}`);
    if (r === 'atestados') return salvaPdf(await atestados(c, i), `atestados-${nm}`);
    if (r === 'atestados-x') return salvaCsv(planAtestados(c, i), `atestados-${nm}`);
    if (r === 'resultados') return salvaPdf(await resultados(c, i), `resultados-${nm}`);
    if (r === 'resultados-x') return salvaCsv(planResultados(c, i), `resultados-${nm}`);
    const { p, js } = await sumulas(c, i, k ? [k] : null);
    return salvaPdf(p, k ? `sumula-jogo-${js[0].n}-${arquivo(`${nEq(c, e, js[0].a)} x ${nEq(c, e, js[0].b)}`)}` : `sumulas-${nm}`);
  }
  g.Relatorios = { quadro, baixar, baixarAtestados, atestados, planAtestados, temSumula, inscritos, resultados, sumulas, planInscritos, planResultados };
})(window);
