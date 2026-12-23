/* Dados do aplicativo em modo demonstração: tudo fica no navegador (localStorage).
   As telas só conversam com o objeto DB. Na versão real, js/banco.js troca as ações daqui pelas do banco. */
(function (g) {
  'use strict';
  const R = g.Regras, CH = 'ct-app-v1', CS = 'ct-app-sessao';
  const uid = p => p + Array.from(crypto.getRandomValues(new Uint8Array(6)), b => (b % 36).toString(36)).join('');
  const token = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
  async function hash(s) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('ct:' + s)); return Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join(''); }
  const iso = d => { const z = new Date(d.getTime() - d.getTimezoneOffset() * 6e4); return z.toISOString().slice(0, 10); };
  const dia = n => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
  const norm = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  class Erro extends Error {}

  /* a disputa em si, sem gravar: usada pela demonstração e pela simulação */
  const M = {
    sortear(c, i, cfg, so) { const e = c.etapas[i], x = DB.montarSorteio(c, i, cfg, so); e.cfg = x.cfg; e.sorteio = { grupos: x.grupos, em: Date.now() }; e.res = {}; e.saidas = []; e.seq = 0; e.encerrada = true; },
    saiu(e, t) { e.saidas.push(t); },
    voltou(e) { e.saidas.pop(); },
    encerrar(e, acabou) { if (acabou) e.cfg.fim = true; else delete e.cfg.fim; },
    desfazerSorteio(e) { e.sorteio = null; e.res = {}; e.saidas = []; },
    lancar(e, j, d) { const a = e.res[j.k]; e.res[j.k] = Object.assign({}, d, { ta: j.a, tb: j.b, seq: d.ok ? (a && a.ok && a.ta === j.a && a.tb === j.b ? a.seq : ++e.seq) : 0 }); }
  };
  /* nomes inventados para a demonstração e a simulação */
  const NOMES = {
    H: ['André', 'Bruno', 'Caio', 'Daniel', 'Eduardo', 'Fábio', 'Gustavo', 'Henrique', 'Igor', 'Jonas', 'Lucas', 'Marcelo', 'Nelson', 'Otávio', 'Paulo', 'Renato', 'Sandro', 'Tiago', 'Vítor', 'Wagner'],
    F: ['Aline', 'Bianca', 'Camila', 'Débora', 'Elisa', 'Fernanda', 'Gisele', 'Helena', 'Isabela', 'Júlia', 'Larissa', 'Mônica'],
    N: ['Barreto', 'Campos', 'Duarte', 'Esteves', 'Farias', 'Guedes', 'Hoffmann', 'Iglesias', 'Junqueira', 'Klein', 'Lacerda', 'Macedo', 'Novaes', 'Pacheco', 'Queiroz', 'Rezende', 'Siqueira', 'Teles', 'Valente', 'Xavier']
  };

  let S = null;
  const DB = {
    naMemoria: M, nomes: NOMES,
    Erro, norm, dia, uid, real: false,
    get s() { return S; },
    salvar() { try { localStorage.setItem(CH, JSON.stringify(S)); } catch (e) { throw new Erro('O armazenamento deste navegador está cheio. Reinicie a demonstração no Perfil.'); } },
    recarregar() { const t = localStorage.getItem(CH); if (t) S = JSON.parse(t); },
    async iniciar() {
      try { DB.recarregar(); } catch (e) { S = null; }
      if (!S) { S = semente(await hash('Torneio@2026')); DB.salvar(); }
    },
    reiniciar() { S = null; localStorage.removeItem(CH); localStorage.removeItem(CS); },

    /* ---------- pessoas ---------- */
    conta() { return DB.s.usuarios.find(u => u.id === localStorage.getItem(CS)) || null; },
    /* quem é administrador e também joga escolhe como quer ver o aplicativo */
    eu() { const u = DB.conta(); return u && u.admin && u.joga && DB.comoAssociado() ? { ...u, admin: false, dupla: true } : u; },
    comoAssociado: () => localStorage.getItem('ct-modo') === 'associado',
    trocarModo() { if (DB.comoAssociado()) localStorage.removeItem('ct-modo'); else localStorage.setItem('ct-modo', 'associado'); },
    joga: u => !u.admin || !!u.joga,
    tipoPerfil: u => !u.admin ? 'associado' : u.joga ? 'ambos' : 'admin',
    sair() { localStorage.removeItem(CS); localStorage.removeItem('ct-modo'); },
    entrarComo(id) { localStorage.setItem(CS, id); },
    async entrar(email, senha) {
      const h = await hash(senha), u = DB.s.usuarios.find(u => u.email === norm(email));
      if (!u || u.senha !== h) throw new Erro('E-mail ou senha não conferem. Confira e tente de novo.');
      DB.entrarComo(u.id); return u;
    },
    async cadastrar(d) {
      const email = norm(d.email);
      if (DB.s.usuarios.some(u => u.email === email)) throw new Erro('Já existe cadastro com este e-mail. Use "Entrar".');
      const mat = d.matricula.trim().toUpperCase();
      if (DB.s.usuarios.some(u => u.matricula === mat)) throw new Erro('Esta matrícula já está cadastrada.');
      const u = { id: uid('u'), nome: d.nome.trim().replace(/\s+/g, ' '), email, nasc: d.nasc, matricula: mat, senha: await hash(d.senha), situacao: 'pendente', dependentes: [], docs: [] };
      DB.s.usuarios.push(u); DB.salvar(); DB.entrarComo(u.id); return u;
    },
    pessoa(pid) {
      for (const u of DB.s.usuarios) {
        if (u.id === pid) return { id: pid, nome: u.nome, resp: u, docs: u.docs, nasc: u.nasc };
        const d = u.dependentes.find(d => d.id === pid); if (d) return { id: pid, nome: d.nome, resp: u, dep: d, docs: d.docs, nasc: d.nasc };
      }
      return null;
    },
    meusPids(u) { return [u.id, ...u.dependentes.map(d => d.id)]; },
    novoDependente(d) { DB.eu().dependentes.push({ id: uid('d'), nome: d.nome.trim(), nasc: d.nasc, parentesco: d.parentesco, docs: [] }); DB.salvar(); },
    removerDependente(id) { const u = DB.conta(); if (DB.pessoa(id).docs.length) throw new Erro('Remova antes os documentos deste dependente.'); u.dependentes = u.dependentes.filter(d => d.id !== id); DB.salvar(); },
    enviarDoc(p, a, leitura) { DB.pessoa(p).docs.push({ id: uid('a'), nome: a.name, tipo: 'Atestado médico', em: dia(0), st: 'analise', leitura: leitura || null }); DB.salvar(); },
    removerDoc(p, id) { const d = DB.pessoa(p).docs, x = d.findIndex(y => y.id === id); if (x >= 0) d.splice(x, 1); DB.salvar(); },
    avaliarDoc(p, id, st, emissao, aptidao) {
      if (st === 'ok' && (!emissao || !aptidao)) throw new Erro('Informe a data do atestado e o que o médico escreveu.');
      if (emissao && emissao > dia(0)) throw new Erro('A data do atestado não pode ser depois de hoje.');
      Object.assign(DB.pessoa(p).docs.find(y => y.id === id), { st, emissao: emissao || null, aptidao: aptidao || null }); DB.salvar();
    },
    maisMeses: somaMes,
    liberado: u => u.admin || !u.situacao || u.situacao === 'ok',
    mudarPerfil(id, tipo) { if (id === DB.conta().id && tipo === 'associado') throw new Erro('Você não pode tirar o seu próprio acesso de administrador.'); const u = DB.s.usuarios.find(x => x.id === id); u.admin = tipo !== 'associado'; u.joga = tipo === 'ambos'; DB.salvar(); },
    /* sem sorteio, a pessoa sai da inscrição; com sorteio, o jogo fica e o nome some */
    excluirPessoa(id) {
      const u = DB.s.usuarios.find(x => x.id === id), ps = DB.meusPids(u), resp = p => { const x = DB.pessoa(p); return x && x.resp.id; };
      const nomes = Object.fromEntries(ps.map(p => [p, 'Atleta removido ' + (1000 + Math.floor(Math.random() * 9000))]));
      DB.s.camps.forEach(c => c.etapas.forEach(e => {
        if (e.sorteio) return e.equipes.forEach(t => t.membros.forEach(m => { if (ps.includes(m.pid)) { m.nome = nomes[m.pid]; delete m.pid; delete m.email; } }));
        e.equipes.forEach(t => { t.membros = t.membros.filter(m => !ps.includes(m.pid) && !(m.email && m.email === u.email)); });
        e.equipes = e.equipes.filter(t => { if (t.rep !== id) return true; const o = t.membros.find(m => m.st === 'ok' && m.pid); if (o) t.rep = resp(o.pid); return !!o; });
      }));
      DB.s.usuarios = DB.s.usuarios.filter(x => x !== u); DB.salvar();
    },
    excluirConta() { const id = DB.conta().id; DB.sair(); DB.excluirPessoa(id); },
    avaliarCadastro(id, st) { DB.s.usuarios.find(u => u.id === id).situacao = st; DB.salvar(); },
    buscar(q) {
      q = norm(q); if (q.length < 3) return [];
      const l = []; DB.s.usuarios.forEach(u => { if (!DB.joga(u) || !DB.liberado(u)) return; l.push({ id: u.id, nome: u.nome }); u.dependentes.forEach(d => l.push({ id: d.id, nome: d.nome, de: u.nome })); });
      return l.filter(p => norm(p.nome).includes(q)).slice(0, 6);
    },

    /* ---------- campeonatos ---------- */
    camp(id) { return DB.s.camps.find(c => c.id === id); },
    eventoDe: c => c.evento || 'anuais',
    doEvento: ev => DB.s.camps.filter(c => DB.eventoDe(c) === (ev || 'anuais')),
    montarCamp(d) {
      const m = R.MODALIDADES[d.modalidade], n = d.porEtapas ? d.nEtapas : 1;
      const c = { id: uid('c'), nome: d.nome.trim(), modalidade: d.modalidade, evento: d.evento || 'anuais', porPais: d.porPais || null, categoria: d.categoria, local: d.local.trim(), max: d.max, porEtapas: !!d.porEtapas,
        ranking: R.PONTOS_RANKING.slice(), resto: R.PONTOS_RESTO, regras: d.regras.trim(), etapas: [] };
      const irmao = c.evento === 'olimpiadas' && DB.doEvento('olimpiadas')[0]; if (irmao) { c.ranking = irmao.ranking.slice(); c.resto = irmao.resto; } // a mesma pontuação em todas as modalidades
      for (let i = 0; i < n; i++) c.etapas.push(novaEtapa(i, d.porEtapas ? somaMes(d.data, i) : d.data, d.porEtapas ? menosDias(somaMes(d.data, i), d.antecedencia) : d.inscAte, m));
      return c;
    },
    criarCamp(d) { const c = DB.montarCamp(d); DB.s.camps.unshift(c); DB.salvar(); return c; },
    proximaEtapa(c) { const u = c.etapas[c.etapas.length - 1], d = somaMes(u.data, 1); return novaEtapa(c.etapas.length, d, menosDias(d, 2), R.MODALIDADES[c.modalidade]); },
    novaEtapa(c) { c.etapas.push(DB.proximaEtapa(c)); DB.salvar(); },
    mudarEtapa(e, d) { Object.assign(e, d); DB.salvar(); },
    mudarPontos(c, l, resto) { c.ranking = l; c.resto = resto; DB.salvar(); },
    excluirEtapa(c, i) { if (c.etapas.length < 2) throw new Erro('Esta é a única etapa. Para apagar tudo, exclua o torneio.'); c.etapas.splice(i, 1); c.etapas.forEach((e, k) => e.n = k + 1); DB.salvar(); },
    excluirCamp(id) { DB.s.camps = DB.s.camps.filter(c => c.id !== id); DB.salvar(); },
    /* numa competição por etapas só a primeira ainda não sorteada recebe inscrição */
    etapaAtual(c) { const i = c.etapas.findIndex(e => !e.sorteio); return i < 0 ? c.etapas.length - 1 : i; },
    situacao(c, i) {
      const e = c.etapas[i];
      if (e.sorteio) return R.montar(e).completo ? 'fim' : 'jogo';
      if (c.porEtapas && i > DB.etapaAtual(c)) return 'breve';
      return e.encerrada || dia(0) > e.inscAte ? 'fechada' : 'aberta';
    },

    /* ---------- equipes ---------- */
    equipe(e, id) { return e.equipes.find(t => t.id === id); },
    ocupados(t) { return t.membros.filter(m => m.st !== 'nao').length; },
    confirmada(t) { return t.membros.some(m => m.st === 'ok') && !t.membros.some(m => m.st === 'pend'); },
    completa(c, t) { const ti = R.MODALIDADES[c.modalidade].tipo; return DB.confirmada(t) && (ti !== 'dupla' || DB.ocupados(t) === 2); },
    ondeJoga(e, pid, menos) { return e.equipes.find(t => t.id !== menos && t.membros.some(m => m.pid === pid && m.st === 'ok')); },
    nomeMembro(m) { const p = m.pid && DB.pessoa(m.pid); return p ? p.nome : m.nome || 'Convidado'; },
    nomeEquipe(c, t) {
      if (!t) return ''; const ti = R.MODALIDADES[c.modalidade].tipo; if (ti === 'equipe' || (t.pais && ti === 'dupla')) return t.nome;
      return (DB.pessoasDe(t) || t.nome || 'Dupla') + (t.pais ? ` (${t.pais})` : '');
    },
    pessoasDe(t) { return t.membros.filter(m => m.st !== 'nao').map(m => curto(DB.nomeMembro(m))).join(' e '); },
    /* países das Olimpíadas: "brasil", "Brasil" e "Brasil 2" são o mesmo, e a numeração é automática */
    paises() { return [...new Set(DB.doEvento('olimpiadas').flatMap(c => c.etapas.flatMap(e => e.equipes.map(t => t.pais))).filter(Boolean))].sort((a, b) => a.localeCompare(b)); },
    proximoPais(c, e, texto) {
      const nome = (texto || '').trim().replace(/\s+/g, ' ').replace(/\s*\d+$/, ''); if (nome.length < 2) return null;
      const pais = DB.paises().find(p => norm(p) === norm(nome)) || nome[0].toUpperCase() + nome.slice(1), l = e.equipes.filter(t => t.pais === pais); let num = 1;
      while (l.some(t => t.nome === `${pais} ${num}`)) num++;
      return { pais, num, tem: l.length, cheio: !!c.porPais && l.length >= c.porPais };
    },
    /* quem não pode cair na mesma chave: o mesmo país, ou equipes com o mesmo nome e número no fim */
    paisDe(c, t) {
      const n = norm(t.pais || (R.MODALIDADES[c.modalidade].tipo === 'equipe' ? t.nome.replace(/\s*\d+$/, '') : ''));
      return !n || (!t.pais && /^(equipe|time|grupo)$/.test(n)) ? t.id : n; // "Equipe 1" e "Equipe 2" não são do mesmo lugar
    },
    inscrever(c, i, u, nome, pids) {
      const e = c.etapas[i], ti = R.MODALIDADES[c.modalidade].tipo;
      if (DB.situacao(c, i) !== 'aberta' && !u.admin) throw new Erro('As inscrições já foram encerradas.');
      if (e.sorteio) throw new Erro('O sorteio já foi feito.');
      let pp = null;
      if (c.evento === 'olimpiadas') {
        pp = DB.proximoPais(c, e, nome); if (!pp || pp.pais.length > 24) throw new Erro('Escreva o país ou a equipe, com até 24 letras.');
        if (ti !== 'equipe' && !pids.length) throw new Erro('Escolha quem vai participar.');
        if (c.porPais && pp.tem + (ti === 'individual' ? pids.length : 1) > c.porPais) throw new Erro(`${pp.pais} já tem ${pp.tem} de ${c.porPais} vagas neste torneio.`);
        nome = ti === 'individual' ? pp.pais : `${pp.pais} ${pp.num}`;
      } else if (ti === 'equipe') { if (!nome.trim()) throw new Erro('Escreva o nome da equipe.'); if (e.equipes.some(t => norm(t.nome) === norm(nome))) throw new Erro('Já existe uma equipe com este nome.'); }
      else if (!pids.length) throw new Erro('Escolha quem vai participar.');
      if (pids.length > c.max && ti !== 'individual') throw new Erro(`O limite é de ${c.max} pessoas.`);
      pids.forEach(p => { if (DB.ondeJoga(e, p)) throw new Erro(`${DB.pessoa(p).nome} já está em outra inscrição.`); });
      const nova = ps => { const t = { id: uid('t'), nome: nome.trim(), ...(pp ? { pais: pp.pais } : {}), rep: u.id, token: token(), membros: ps.map(p => ({ pid: p, st: 'ok' })) }; e.equipes.push(t); return t; };
      const r = ti === 'individual' ? pids.map(p => nova([p]))[0] : nova(pids);
      DB.salvar(); return r;
    },
    adicionar(c, i, t, d, quem) {
      const e = c.etapas[i];
      if (e.sorteio && !quem.admin) throw new Erro('O sorteio já foi feito.');
      if (DB.ocupados(t) >= c.max) throw new Erro('Não há mais vagas.');
      if (d.pid) {
        const p = DB.pessoa(d.pid);
        if (DB.ondeJoga(e, d.pid, t.id)) throw new Erro(`${p.nome} já está em outra inscrição.`);
        t.membros = t.membros.filter(m => !(m.pid === d.pid && m.st === 'nao'));
        if (t.membros.some(m => m.pid === d.pid)) throw new Erro(`${p.nome} já está na lista.`);
        t.membros.push({ pid: d.pid, st: p.resp.id === quem.id ? 'ok' : 'pend' });
      } else {
        const em = norm(d.email), u = em && DB.s.usuarios.find(u => u.email === em);
        if (u) return DB.adicionar(c, i, t, { pid: u.id }, quem);
        if (em && t.membros.some(m => m.email === em && m.st === 'pend')) throw new Erro('Este e-mail já foi convidado.');
        t.membros.push({ nome: d.nome.trim(), email: em, aberto: !em, st: 'pend' });
      }
      DB.salvar();
    },
    remover(t, ix) { t.membros.splice(ix, 1); DB.salvar(); },
    cancelar(e, tid) { e.equipes = e.equipes.filter(t => t.id !== tid); DB.salvar(); },
    convitesDe(u) {
      const l = [], ps = DB.meusPids(u);
      DB.s.camps.forEach(c => c.etapas.forEach((e, i) => { if (!e.sorteio) e.equipes.forEach(t => { if (t.membros.some(m => m.st === 'pend' && (ps.includes(m.pid) || (m.email && m.email === u.email)))) l.push({ c, e, i, t }); }); }));
      return l;
    },
    porToken(k) { if (!k) return null; for (const c of DB.s.camps) for (let i = 0; i < c.etapas.length; i++) { const t = c.etapas[i].equipes.find(t => t.token === k); if (t) return { c, e: c.etapas[i], i, t }; } return null; },
    /* convite que este usuário vai ocupar: o dele, o do e-mail dele ou um aberto por link */
    meuConvite(t, u) {
      const ps = DB.meusPids(u);
      return t.membros.find(m => m.st === 'pend' && (ps.includes(m.pid) || (m.email && m.email === u.email))) || t.membros.find(m => m.st === 'pend' && m.aberto) || null;
    },
    vagasPara(c, t, u) { const ps = DB.meusPids(u), meu = t.membros.filter(m => m.st === 'pend' && (ps.includes(m.pid) || (m.email && m.email === u.email))).length || (DB.meuConvite(t, u) ? 1 : 0); return c.max - DB.ocupados(t) + meu; },
    aceitar(c, i, t, u, pids) {
      const e = c.etapas[i];
      if (e.sorteio) throw new Erro('O sorteio já foi feito. Fale com a organização.');
      if (!pids.length) throw new Erro('Escolha quem vai participar.');
      if (pids.length > DB.vagasPara(c, t, u)) throw new Erro('Não há vaga para todos. Escolha menos pessoas.');
      pids.forEach(p => { if (DB.ondeJoga(e, p, t.id)) throw new Erro(`${DB.pessoa(p).nome} já está em outra inscrição.`); });
      const ps = DB.meusPids(u), meu = DB.meuConvite(t, u);
      t.membros = t.membros.filter(m => m !== meu && !(m.st !== 'ok' && (ps.includes(m.pid) || (m.email && m.email === u.email))));
      pids.forEach(p => { if (!t.membros.some(m => m.pid === p)) t.membros.push({ pid: p, st: 'ok' }); });
      DB.salvar();
    },
    recusar(t, u) { const ps = DB.meusPids(u); t.membros.forEach(m => { if (m.st === 'pend' && (ps.includes(m.pid) || (m.email && m.email === u.email))) m.st = 'nao'; }); DB.salvar(); },

    /* ---------- disputa ---------- */
    montarSorteio(c, i, cfg, soConfirmadas) {
      const e = c.etapas[i], ids = e.equipes.filter(t => !soConfirmadas || DB.completa(c, t)).map(t => t.id), er = R.validar(ids.length, cfg);
      if (er) throw new Erro(er);
      const elim1 = R.semJogos(cfg.sistema) || (cfg.sistema !== 'rodizio' && cfg.grupos === 1);
      const f = Object.assign({}, cfg, { grupos: R.semJogos(cfg.sistema) ? 1 : cfg.grupos, final: elim1 ? 0 : cfg.final });
      return { cfg: f, grupos: R.sortear(ids, f.grupos, null, id => DB.paisDe(c, DB.equipe(e, id)), f.sistema === 'simples' || f.sistema === 'dupla') };
    },
    sortear(...a) { M.sortear(...a); DB.salvar(); },
    saiu(...a) { M.saiu(...a); DB.salvar(); },
    voltou(e) { M.voltou(e); DB.salvar(); },
    encerrar(...a) { M.encerrar(...a); DB.salvar(); },
    desfazerSorteio(e) { M.desfazerSorteio(e); DB.salvar(); },
    temResultado(e) { return Object.values(e.res).some(r => r.ok) || e.saidas.length > 0; },
    lancar(...a) { M.lancar(...a); DB.salvar(); },

    /* ranking individual das etapas concluídas */
    ranking(c) {
      const T = {};
      c.etapas.forEach((e, i) => {
        if (!e.sorteio) return; const m = R.montar(e); if (!m.completo) return;
        m.ordem.forEach(id => { const l = m.lugar[id], p = R.pontosDoLugar(l, c.ranking, c.resto); DB.equipe(e, id).membros.filter(x => x.st !== 'nao').forEach(x => { const k = x.pid || 'n:' + norm(x.nome) + (x.email || ''); (T[k] = T[k] || { pid: x.pid, nome: DB.nomeMembro(x), et: {}, total: 0, tit: 0, vice: 0 }); T[k].et[i] = { l, p }; T[k].total += p; if (l === 1) T[k].tit++; if (l === 2) T[k].vice++; }); });
      });
      const l = Object.values(T).sort((a, b) => b.total - a.total || b.tit - a.tit || b.vice - a.vice || a.nome.localeCompare(b.nome));
      l.forEach((x, i) => { const a = l[i - 1]; x.pos = a && a.total === x.total && a.tit === x.tit && a.vice === x.vice ? a.pos : i + 1; });
      return l;
    },
    /* gols, pontos e cartões por atleta */
    numeros(e) {
      const T = {}, m = R.montar(e); if (!m) return { atletas: [], equipes: [] };
      const Q = {};
      m.jogos.forEach(j => { if (!j.r) return;
        [[j.a, j.r.a, j.r.b], [j.b, j.r.b, j.r.a]].forEach(([t, f, s]) => { const q = Q[t] = Q[t] || { t, J: 0, GP: 0, GC: 0 }; q.J++; q.GP += f; q.GC += s; });
        (j.r.ev || []).forEach(v => { const k = v.t + v.m, x = T[k] = T[k] || { t: v.t, m: v.m, gol: 0, ponto: 0, amarelo: 0, vermelho: 0, destaque: 0 }; x[v.tipo] += v.q || 1; }); });
      return { atletas: Object.values(T), equipes: Object.values(Q) };
    }
  };
  function curto(n) { const p = n.trim().split(/\s+/); return p.length < 2 ? n : `${p[0]} ${p[p.length - 1]}`; }
  DB.curto = curto;
  function somaMes(d, n) { const x = new Date(d + 'T12:00'), q = x.getDate(); x.setDate(1); x.setMonth(x.getMonth() + n); x.setDate(Math.min(q, new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())); return iso(x); }
  function menosDias(d, n) { const x = new Date(d + 'T12:00'); x.setDate(x.getDate() - n); return iso(x); }
  function novaEtapa(i, data, inscAte, m) { return { n: i + 1, data, inscAte, encerrada: false, equipes: [], cfg: { pts: m.pts.slice() }, sorteio: null, res: {}, saidas: [], seq: 0 }; }

  /* ---------- dados de exemplo (pessoas fictícias) ---------- */
  /* atestados inventados: a maioria em dia, alguns vencidos, perto de vencer, com restrição ou por conferir */
  function exemploDoc(id, em, r) {
    const n = +id.slice(1), idade = n % 11 === 0 ? 380 : n % 7 === 0 ? 345 : 15 + n % 90, data = dia(Math.min(em, -idade)), aptidao = n % 13 === 0 ? 'restricao' : 'apto';
    const doc = { id, nome: 'atestado.pdf', tipo: 'Atestado médico', em: dia(em), st: r ? 'ok' : 'analise', leitura: { data: n % 10 === 4 ? null : data, apto: aptidao, nome: n % 9 !== 0, prazo: null, nota: null, duvida: false } };
    return r ? Object.assign(doc, { emissao: data, aptidao }) : doc;
  }
  function semente(senha) {
    let x = 20261; const rnd = n => { x = (x * 16807) % 2147483647; return x % n; };
    const { H, F, N } = NOMES;
    const us = [
      { id: 'uadmin', nome: 'Organização', email: 'admin@exemplo.com', nasc: '1985-01-01', matricula: 'ADMIN', senha, admin: true, dependentes: [], docs: [] },
      { id: 'urafael', nome: 'Rafael Andrade', email: 'rafael@exemplo.com', nasc: '1988-05-14', matricula: 'EX0001', senha, dependentes: [{ id: 'dpedro', nome: 'Pedro Andrade', nasc: '2008-09-02', parentesco: 'Filho(a)', docs: [] }], docs: [{ id: 'doc1', nome: 'atestado-rafael.pdf', tipo: 'Atestado médico', em: dia(-12), st: 'analise', leitura: { data: dia(-15), apto: 'apto', nome: true, prazo: null, nota: null, duvida: false } }] }
    ];
    const homens = [], mulheres = [], vistos = new Set();
    const cria = (L, dest, qt) => { while (dest.length < qt) { const n = `${L[rnd(L.length)]} ${N[rnd(N.length)]}`; if (vistos.has(n)) continue; vistos.add(n); const id = 'u' + us.length; us.push({ id, nome: n, email: norm(n).replace(/\s/g, '.') + '@exemplo.com', nasc: `${1975 + rnd(28)}-0${1 + rnd(9)}-1${rnd(9)}`, matricula: 'EX' + String(us.length).padStart(4, '0'), senha, dependentes: [], docs: rnd(5) ? [exemploDoc('x' + us.length, -20 - rnd(30), rnd(6))] : [] }); dest.push(id); } };
    cria(H, homens, 78); cria(F, mulheres, 24);
    cria(H, [], 1); cria(F, [], 1); us.slice(-2).forEach(u => { u.situacao = 'pendente'; u.docs = []; });
    let tk = 0; const eq = (nome, rep, pids, pend) => ({ id: 't' + (++tk), nome, rep, token: 'exemplo' + tk, membros: pids.map((p, i) => ({ pid: p, st: pend && i >= pids.length - pend ? 'pend' : 'ok' })) });
    const base = (id, nome, modalidade, categoria, extra) => Object.assign({ id, nome, modalidade, categoria, local: 'Centro esportivo', max: R.MODALIDADES[modalidade].max, porEtapas: false, ranking: R.PONTOS_RANKING.slice(), resto: R.PONTOS_RESTO, regras: '', etapas: [] }, extra);
    const ano = new Date().getFullYear();
    const vence = (e, j, k) => { e.res[j.k] = Object.assign({ ok: true, ta: j.a, tb: j.b, seq: ++e.seq, ev: [] }, k); };

    /* Futsal em andamento */
    const fs = base('cfutsal', `Copa de Futsal ${ano}`, 'futsal', 'Masculino', { local: 'Ginásio principal', regras: 'Dois tempos de 20 minutos.' });
    const e1 = novaEtapa(0, dia(-14), dia(-20), R.MODALIDADES.futsal); fs.etapas.push(e1);
    ['Brasil', 'Argentina', 'Uruguai', 'Portugal', 'Espanha', 'Itália', 'França', 'Croácia'].forEach((n, i) => { const p = homens.slice(i * 8, i * 8 + 8); if (!i) p.unshift('urafael'); e1.equipes.push(eq(n, p[0], p)); });
    e1.cfg = { sistema: 'rodizio', grupos: 2, final: 4, terceiro: true, pts: [3, 1, 0] }; e1.encerrada = true;
    e1.sorteio = { grupos: [['t1', 't2', 't6', 't8'], ['t3', 't4', 't5', 't7']], em: Date.now() };
    let m = R.montar(e1);
    m.jogos.filter(j => j.lado === 'R').forEach((j, i) => {
      const r = +j.k.split('R')[1].split('-')[0], info = { data: dia(r === 2 ? 3 : r * 7 - 14), hora: `${18 + (i % 4 >> 1)}:${i % 2 ? '45' : '00'}`, local: 'Ginásio principal' };
      if (r === 2) { e1.res[j.k] = info; return; }
      const a = rnd(5), b = rnd(4), ev = []; [[j.a, a], [j.b, b]].forEach(([t, q]) => { for (let z = 0; z < q; z++) ev.push({ t, m: e1.equipes.find(y => y.id === t).membros[rnd(4)].pid, tipo: 'gol' }); if (rnd(2)) ev.push({ t, m: e1.equipes.find(y => y.id === t).membros[rnd(8)].pid, tipo: 'amarelo' }); if (!rnd(9)) ev.push({ t, m: e1.equipes.find(y => y.id === t).membros[rnd(8)].pid, tipo: 'vermelho' }); });
      vence(e1, j, Object.assign(info, { a, b, ev }));
    });
    /* um atleta com o segundo amarelo, para mostrar a suspensão */
    const am = Object.values(e1.res).filter(r => r.ok).sort((p, q) => p.seq - q.seq).flatMap(r => r.ev).find(v => v.tipo === 'amarelo'), ult = Object.values(e1.res).filter(r => r.ok && (r.ta === am.t || r.tb === am.t)).sort((p, q) => q.seq - p.seq)[0];
    if (ult.ev.filter(v => v.m === am.m && v.tipo === 'amarelo').length === 0) ult.ev.push({ t: am.t, m: am.m, tipo: 'amarelo' });

    /* Futebol 7 livre com 10 equipes, pronto para o sorteio */
    const f7 = base('cfut7', `Campeonato de Futebol 7 livre ${ano + 1}`, 'fut7l', 'Masculino', { local: 'Campo 2', regras: 'Dois tempos de 25 minutos. Até 15 atletas por equipe.' });
    const e2 = novaEtapa(0, dia(30), dia(12), R.MODALIDADES.fut7l); f7.etapas.push(e2);
    ['Águias', 'Falcões', 'Leões', 'Tigres', 'Lobos', 'Touros', 'Panteras', 'Tubarões', 'Dragões', 'Veteranos'].forEach((n, i) => e2.equipes.push(eq(n, homens[i * 7], homens.slice(i * 7, i * 7 + 7), i === 3 || i === 8 ? 2 : 0)));
    const e2r = e2.equipes[1]; e2r.membros.push({ pid: 'urafael', st: 'pend' });

    /* Vôlei feminino com inscrições abertas */
    const vf = base('cvolei', `Copa de Vôlei ${ano + 1}`, 'volei', 'Feminino', { local: 'Ginásio principal', regras: 'Melhor de 3 sets.' });
    const e3 = novaEtapa(0, dia(45), dia(25), R.MODALIDADES.volei); vf.etapas.push(e3);
    ['Saque', 'Bloqueio', 'Levantada'].forEach((n, i) => e3.equipes.push(eq(n, mulheres[i * 8], mulheres.slice(i * 8, i * 8 + 8), i ? 1 : 0)));

    /* Truco: 10 etapas, 9 concluídas */
    const tr = base('ctruco', `Torneio de Truco ${ano}`, 'truco', 'Misto / livre', { porEtapas: true, local: 'Espaço Soccer', regras: 'Inscrição em dupla, ranking individual. Eliminatória dupla.' });
    const jogadores = ['urafael', ...homens.slice(0, 39)];
    for (let i = 0; i < 10; i++) {
      const e = novaEtapa(i, dia((i - 9) * 30 + 9), dia((i - 9) * 30 + 7), R.MODALIDADES.truco); tr.etapas.push(e);
      const p = jogadores.slice(); if (i % 3 === 2) p.push(p.splice(1, 1)[0]);
      if (i === 9) { for (let d = 1; d < 13; d++) e.equipes.push(eq('', p[d * 2], [p[d * 2], p[d * 2 + 1]], d === 4 || d === 9 ? 1 : 0)); continue; }
      const qt = 20 - (i % 4); for (let d = 0; d < qt; d++) e.equipes.push(eq('', p[d * 2], [p[d * 2], p[d * 2 + 1]]));
      e.encerrada = true; e.cfg = { sistema: 'dupla', grupos: 1, final: 0, terceiro: false, pts: [1, 0, 0] };
      e.sorteio = { grupos: [R.embaralhar(e.equipes.map(t => t.id), rnd)], em: Date.now() };
      for (;;) { const q = R.montar(e).jogos.filter(j => !j.oculto && j.pronto && !j.r); if (!q.length) break; q.forEach(j => { const fa = +j.a.slice(1) * 7 % 13, fb = +j.b.slice(1) * 7 % 13, w = rnd(20 + fa + fb) < 10 + fa; vence(e, j, { a: w ? 1 : 0, b: w ? 0 : 1 }); }); }
    }

    /* Poker individual */
    const pk = base('cpoker', `Torneio de Poker ${ano + 1}`, 'poker', 'Misto / livre', { local: 'Salão social', regras: 'Inscrição individual.' });
    const e5 = novaEtapa(0, dia(20), dia(15), R.MODALIDADES.poker); pk.etapas.push(e5);
    [...homens.slice(40, 47), ...mulheres.slice(0, 3)].forEach(p => e5.equipes.push(eq('', p, [p])));
    return { usuarios: us, camps: [fs, tr, f7, vf, pk] };
  }
  g.DB = DB;
})(window);
