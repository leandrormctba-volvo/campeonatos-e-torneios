/* Telas do associado e peças usadas por todas as telas. */
(function (g) {
  'use strict';
  const R = g.Regras, DB = g.DB;

  /* h`...` monta HTML escapando todo valor; só o que já veio de h`` ou cru() entra como HTML */
  class Cru { constructor(t) { this.t = t; } toString() { return this.t; } }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const val = v => v === null || v === undefined || v === false || v === true ? '' : Array.isArray(v) ? v.map(val).join('') : v instanceof Cru ? v.t : esc(v);
  const h = (s, ...v) => new Cru(s.reduce((a, x, i) => a + x + (i < v.length ? val(v[i]) : ''), ''));
  const cru = t => new Cru(t);
  const $ = (q, e) => (e || document).querySelector(q);
  const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const fdata = d => { if (!d) return ''; const [a, m, x] = d.split('-'); return `${+x} ${MES[m - 1]}${+a !== new Date().getFullYear() ? ' ' + a : ''}`; };
  const pl = (n, s, p) => `${n} ${n === 1 ? s : p}`;
  const mod = c => R.MODALIDADES[c.modalidade];
  const eu = () => DB.eu();
  const nEq = (c, e, id) => DB.nomeEquipe(c, DB.equipe(e, id));
  /* só o futebol suspende por cartão */
  const suspensos = (c, m) => mod(c).placar === 'gols' ? R.suspensos(m) : { fora: {}, em: {} };
  const minha = t => { const u = eu(); return !!(u && t && !u.admin && (t.rep === u.id || t.membros.some(m => m.st !== 'nao' && DB.meusPids(u).includes(m.pid)))); };
  const unid = (c, n) => { const t = mod(c).tipo; return t === 'equipe' ? pl(n, 'equipe', 'equipes') : t === 'dupla' ? pl(n, 'dupla', 'duplas') : mod(c).chegada ? pl(n, 'participante', 'participantes') : pl(n, 'jogador', 'jogadores'); };
  const nomeUnid = c => ({ equipe: 'Equipes', dupla: 'Duplas', individual: mod(c).chegada ? 'Participantes' : 'Jogadores' }[mod(c).tipo]);

  const IC = {
    casa: 'M3 11 12 4l9 7v9h-6v-6H9v6H3z', taca: 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 20h8', carta: 'M3 6h18v12H3zM3 7l9 7 9-7',
    pessoa: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c1-4 4-6 8-6s7 2 8 6', mais: 'M12 5v14M5 12h14', grupo: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2 20c.6-4 3-6 7-6s6.4 2 7 6M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.5c2.300.8 3.600 2.600 4 5.500',
    atestado: 'M8 4H6v17h12V4h-2M9 3h6v3H9zM12 10v7M8.500 13.500h7',
    medalha: 'M7 3l5 7 5-7M12 21a5.500 5.500 0 1 0 0-11 5.500 5.500 0 0 0 0 11zM12 13.500v4',
    lixo: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5', volta: 'M15 5l-7 7 7 7', x: 'M6 6l12 12M18 6 6 18', clipe: 'M20 11l-8.5 8.5a5 5 0 0 1-7-7L13 4a3.4 3.4 0 0 1 5 5l-8.5 8.5a1.7 1.7 0 0 1-2.5-2.5L14.500 7.500'
  };
  const ic = (n, c) => cru(`<svg class="ic ${c || ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[n]}"/></svg>`);

  /* linhas do piso de cada modalidade */
  const ARTE = {
    campo: '<rect x="6" y="6" width="308" height="188"/><path d="M160 6v188M6 52h52v96H6M314 52h-52v96h52M6 78h20v44H6M314 78h-20v44h20"/><circle cx="160" cy="100" r="36"/><path d="M58 80a24 24 0 0 1 0 40M262 80a24 24 0 0 0 0 40"/>',
    volei: '<rect x="20" y="20" width="280" height="160"/><path d="M114 20v160M206 20v160"/><path d="M160 8v184" stroke-dasharray="5 5" stroke-width="6"/>',
    basquete: '<rect x="6" y="6" width="308" height="188"/><path d="M160 6v188M6 68h74v64H6M314 68h-74v64h74M6 20h34a80 80 0 0 1 0 160H6M314 20h-34a80 80 0 0 0 0 160h34"/><circle cx="160" cy="100" r="28"/><circle cx="80" cy="100" r="28"/><circle cx="240" cy="100" r="28"/>',
    pista: '<rect x="8" y="14" width="304" height="172" rx="86"/><rect x="22" y="28" width="276" height="144" rx="72"/><rect x="36" y="42" width="248" height="116" rx="58"/><rect x="50" y="56" width="220" height="88" rx="44"/><path d="M196 14v42M196 144v42"/>',
    mesa: '<rect x="30" y="30" width="260" height="140"/><path d="M30 100h260"/><path d="M160 16v168" stroke-width="5" stroke-dasharray="4 4"/>',
    piscina: '<rect x="10" y="16" width="300" height="168"/><path d="M10 44h300M10 72h300M10 100h300M10 128h300M10 156h300" stroke-dasharray="9 5"/><path d="M34 16v168M286 16v168"/>',
    areia: '<rect x="24" y="22" width="272" height="156"/><path d="M160 8v184" stroke-width="5" stroke-dasharray="4 4"/><path d="M24 100c22-10 40 10 62 0s40-10 62 0M172 100c22-10 40 10 62 0s40-10 62 0" opacity=".6"/>',
    tenis: '<rect x="16" y="24" width="288" height="152"/><path d="M16 44h288M16 156h288M84 44v112M236 44v112M84 100h152M16 100h8M296 100h8"/><path d="M160 12v176" stroke-width="5" stroke-dasharray="4 4"/>',
    bike: '<circle cx="92" cy="122" r="50"/><circle cx="234" cy="122" r="50"/><path d="M92 122l38-64h76l28 64M130 58l34 64H92M164 122l42-64M120 44h26M206 58l-8-24h24"/><circle cx="164" cy="122" r="9"/>',
    podio: '<path d="M30 190v-62h84v62M114 190V76h92v114M206 190v-44h84v44M16 190h288"/><path d="M160 18l9 18 20 3-14 14 3 20-18-9-18 9 3-20-14-14 20-3z"/>',
    rua: '<path d="M-10 168C70 168 90 34 170 34S260 112 330 100M-10 212C100 212 120 82 172 82S268 160 330 148"/><path d="M-10 190C86 190 106 58 171 58S264 136 330 124" stroke-dasharray="14 12"/>',
    cartas: '<g transform="rotate(-14 120 110)"><rect x="72" y="26" width="96" height="140" rx="9"/><path d="M120 66c18 18 30 26 30 40 0 12-16 16-24 6l5 20h-22l5-20c-8 10-24 6-24-6 0-14 12-22 30-40z"/></g><g transform="rotate(12 220 100)"><rect x="176" y="30" width="96" height="140" rx="9"/><path d="M224 132c-20-16-32-26-32-40 0-18 24-22 32-6 8-16 32-12 32 6 0 14-12 24-32 40z"/></g>'
  };
  /* ícones de esporte das Olimpíadas, em 48 x 48 */
  const gira = (p, n) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${i * 360 / n} 24 24)">${p}</g>`).join('');
  const bolaVolei = gira('<path d="M24 24c-4.500-6.500-4.500-12.500-1.800-17.800M14.200 9c-1.200 7 .8 12.800 4.800 17.700"/>', 3);
  const ESPORTE = {
    futebol: '<circle cx="24" cy="24" r="18"/><path d="M24 15.500l8 5.800-3.100 9.400H19.100L16 21.300z"/>' + gira('<path d="M24 15.500V6"/>', 5),
    volei: '<circle cx="24" cy="24" r="18"/>' + bolaVolei,
    basquete: '<circle cx="24" cy="24" r="18"/><path d="M6 24h36M24 6v36M11.300 11.300c7 7 7 18.400 0 25.400M36.700 11.300c-7 7-7 18.400 0 25.400"/>',
    areia: '<g transform="translate(6.500 -3) scale(.73)"><circle cx="24" cy="24" r="18"/>' + bolaVolei + '</g><path d="M5 35c4.700-3.600 8-3.600 12.700 0s8 3.600 12.600 0 8-3.600 12.700 0M5 42.500c4.700-3.600 8-3.600 12.700 0s8 3.600 12.600 0 8-3.600 12.700 0"/>',
    beach: '<g transform="rotate(42 24 24)"><rect x="13.500" y="1" width="21" height="27" rx="10.500"/><path d="M19.500 10h.1M24 10h.1M28.500 10h.1M19.500 15.500h.1M24 15.500h.1M28.500 15.500h.1M24 21h.1" stroke-width="3.200"/><path d="M21.500 28v16h5V28"/></g><circle cx="38.500" cy="37.500" r="4"/>',
    tenismesa: '<g transform="rotate(42 24 24)"><path d="M12 14a12 12 0 1 1 24 0c0 6-3.500 9.500-8 12H20c-4.500-2.500-8-6-8-12z"/><path d="M13.500 20.500h21M21 26v17h6V26"/></g><circle cx="38.500" cy="37" r="4"/>',
    tenis: '<g transform="rotate(42 24 24)"><ellipse cx="24" cy="14" rx="11" ry="13.500"/><path d="M18.500 2.800v22.400M24 .5v27M29.500 2.800v22.400M13.600 9.500h20.800M13.600 18.500h20.800M24 27.500V46"/></g><circle cx="38.500" cy="37.500" r="4"/>',
    atletismo: '<circle cx="24" cy="27.500" r="15.500"/><path d="M24 27.500l6-7M19.500 4.500h9M24 4.500V12M35.500 12.500l3.500 3.500"/>',
    natacao: '<circle cx="35.500" cy="16.500" r="4.300"/><path d="M7.500 25.500l11-8.500-5-5.500 8.500-2.500M18.500 17l10.500 9.500"/><path d="M4.500 33.500c4.900-3.800 8.100-3.800 13 0s8.100 3.800 13 0 8.100-3.800 13 0M4.500 41.500c4.900-3.800 8.100-3.800 13 0s8.100 3.800 13 0 8.100-3.800 13 0"/>',
    corrida: '<circle cx="31" cy="8.500" r="4.300"/><path d="M27.500 17l-7 11 8 6-3 10.500M20.500 28l-4.500 7.500H7.500M27.500 17l-9.500-1.500-5 7M27.500 17l5.500 7h7.500"/>',
    bike: '<circle cx="11.500" cy="31.500" r="8.500"/><circle cx="36.500" cy="31.500" r="8.500"/><path d="M11.500 31.500l7-14h13.500l4.500 14M18.500 17.500l6 14h-13M24.500 31.500l7.500-14M15 13h6.500M32 17.500l-2-6.500h6.500"/>',
    extra1: '<path d="M14 6h20v12a10 10 0 0 1-20 0zM14 10H7c0 7 3 10.500 7.500 11M34 10h7c0 7-3 10.500-7.500 11M24 28v8M15 42h18l-2.500-6h-13z"/>',
    extra2: '<path d="M27.500 4.500L10.500 27h12l-2.500 16.500L37.500 20h-12z"/>'
  };
  ESPORTE.futebolf = ESPORTE.futebol; ESPORTE.basquetebol = ESPORTE.basquete;
  const esporte = k => cru(`<svg class="esp" viewBox="0 0 48 48" aria-hidden="true">${ESPORTE[k] || ESPORTE.extra1}</svg>`);
  /* peças coloridas, uma ao lado da outra; nunca ficam atrás da marca */
  const PECAS = ['futebol', 'natacao', 'tenis', 'corrida', 'volei', 'bike', 'basquete', 'atletismo', 'tenismesa', 'areia'];
  const mosaico = () => h`<span class="mosaico" aria-hidden="true">${PECAS.map((k, i) => h`<span class="peca c${(i * 3 + (i > 4 ? 2 : 0)) % 5} f${i % 4}" style="--n:${i}">${esporte(k)}</span>`)}</span>`;
  const arte = c => cru(`<svg class="arte" viewBox="0 0 320 200" aria-hidden="true">${ARTE[mod(c).arte]}</svg>`);
  const SIT = { aberta: 'Inscrições abertas', fechada: 'Inscrições encerradas', jogo: 'Em andamento', fim: 'Encerrado', breve: 'Em breve' };
  const selo = s => h`<span class="selo s-${s}">${SIT[s]}</span>`;
  const vazio = (t, b) => h`<div class="vazio"><p>${t}</p>${b}</div>`;
  const campo = (rot, html, dica) => h`<label class="campo"><span>${rot}</span>${html}${dica && h`<small>${dica}</small>`}</label>`;
  /* volta para a tela de onde a pessoa veio; sem histórico, vai para o endereço de cima (pai) */
  const voltar = (pai, cl, fixo) => h`<a class="volta ${cl || ''}" href="${pai}" data-ac="voltar" ${cru(fixo ? 'data-fixo="1"' : '')}>${ic('volta')}${fixo || 'Voltar'}</a>`; // fixo: sempre para o pai, com este nome
  const aqui = b => cru(b ? 'aria-current="page"' : '');

  /* ---------- moldura ---------- */
  function moldura(rota, corpo) {
    const u = eu(), n = u.admin ? DB.s.usuarios.filter(x => x.situacao === 'pendente').length : DB.convitesDe(u).length;
    const AT = ['atestados', 'atestado', 'Atestado médico', u.admin ? g.Atestado.pendentes().length : 0];
    const oli = area() === 'olimpiadas', it = oli
      ? [['', 'casa', 'Olimpíadas'], ['campeonatos', 'taca', 'Torneios'], ['quadro', 'medalha', 'Quadro'], u.admin ? ['associados', 'grupo', 'Associados', n] : ['convites', 'carta', 'Convites', n], AT, ['perfil', 'pessoa', u.admin ? 'Conta' : 'Perfil']]
      : u.admin
      ? [['', 'casa', 'Painel'], ['campeonatos', 'taca', 'Torneios'], ['novo', 'mais', 'Novo'], ['associados', 'grupo', 'Associados', n], AT, ['perfil', 'pessoa', 'Conta']]
      : [['', 'casa', 'Início'], ['campeonatos', 'taca', 'Torneios'], ['convites', 'carta', 'Convites', n], AT, ['perfil', 'pessoa', 'Perfil']];
    const ativo = { c: 'campeonatos', inscrever: 'campeonatos', equipe: 'campeonatos', convite: 'convites', modalidade: '' }[rota]; const atual = ativo === undefined ? rota : ativo;
    return h`<header class="topo"><a href="#/" class="marca" aria-label="Campeonatos e Torneios, início">${marcaSite()}</a>${u.dupla || (u.admin && u.joga) ? h`<div class="modo" role="group" aria-label="Ver como">${[['Administração', u.admin], ['Associado', !u.admin]].map(([n, b]) => h`<button ${cru(b ? 'aria-pressed="true"' : 'aria-pressed="false" data-ac="modo"')}>${n}</button>`)}</div>` : u.admin && h`<span class="papel">Administração</span>`}<a class="area" href="#/escolher"><b>${AREAS[area() || 'anuais'].curto}</b><span>Trocar</span></a></header>
    <nav class="nav" aria-label="Principal">${it.map(([r, i, t, b]) => h`<a href="#/${r}" ${aqui(atual === r)}>${ic(i)}<span>${r === 'atestados' ? cru('Atestado<i> médico</i>') : t}</span>${b ? h`<b class="conta" aria-label="${r === 'atestados' ? pl(b, 'atestado para conferir', 'atestados para conferir') : u.admin ? pl(b, 'cadastro para aprovar', 'cadastros para aprovar') : pl(b, 'convite pendente', 'convites pendentes')}">${b}</b>` : ''}</a>`)}</nav>
    <main id="conteudo" tabindex="-1">${corpo}</main>`;
  }

  /* ---------- entrada ---------- */
  /* as duas áreas do aplicativo; a escolha fica guardada até a pessoa sair */
  const AREAS = {
    anuais: { curto: 'Torneios anuais', naPorta: 'Campeonatos e Torneios Anuais', porta: 'Futebol, vôlei, basquete, truco e poker, durante o ano todo.', arte: 'campo' },
    olimpiadas: { curto: 'Olimpíadas Empresariais', sobre: 'Todas as modalidades, com quadro de medalhas e de pontos.', porta: 'Futebol, tênis, natação, corrida, bike e mais, com quadro de medalhas.', arte: 'pista' }
  };
  const area = k => { if (k) localStorage.setItem('ct-area', k); const v = localStorage.getItem('ct-area'); return AREAS[v] ? v : ''; };
  const quadra = k => cru(`<svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${ARTE[k]}</svg>`);
  /* marca do site: troféu no círculo central da quadra */
  const simbolo = () => h`<span class="simbolo">${ic('taca')}</span>`;
  const marcaSite = () => h`<span class="marca-site">${simbolo()}<b>Campeonatos<br>e Torneios</b></span>`;
  /* marca das Olimpíadas Empresariais: fica sempre em fundo branco, sem nada atrás nem por cima */
  const logoOli = () => h`<span class="logo-oli">${cru('<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#e8472c" d="M0 22.500V11A11 11 0 0 1 11 0h11.500v11.500a11 11 0 0 1-11 11z"/><path fill="#ffb81c" d="M48 22.500V11A11 11 0 0 0 37 0H25.500v11.500a11 11 0 0 0 11 11z"/><path fill="#1592c4" d="M0 25.500V37a11 11 0 0 0 11 11h11.500V36.500a11 11 0 0 0-11-11z"/><path fill="#0c5868" d="M48 25.500V37a11 11 0 0 1-11 11H25.500V36.500a11 11 0 0 1 11-11z"/></svg>')}<b>Olimpíadas<br>Empresariais</b></span>`;
  /* aparece depois do login */
  const telaEscolha = () => h`<main class="portas" id="conteudo" tabindex="-1"><header>${simbolo()}<h1>${DB.conta().nome.split(' ')[0]}, para onde você quer ir?</h1>${area() ? h`<a class="volta escura" href="#/" data-ac="voltar">Voltar</a>` : ''}<button class="texto" data-ac="sair">Sair</button></header>${Object.entries(AREAS).map(([k, a]) => h`<button class="porta p-${k}" data-ac="area" data-v="${k}">${k === 'olimpiadas' ? h`${mosaico()}${logoOli()}` : h`${quadra(a.arte)}<strong>${a.naPorta}</strong>`}<span class="diz">${a.porta}</span><em>Entrar</em></button>`)}</main>`;
  /* entrada: serve para as duas áreas; só muda quando a pessoa chega por um convite das Olimpíadas */
  function abertura(dentro) {
    const oli = area() === 'olimpiadas';
    return h`<main class="entrada ${oli ? 'e-olimpiadas' : ''}" id="conteudo" tabindex="-1"><section class="entrada-arte">${oli ? '' : quadra('campo')}${simbolo()}${oli ? h`<h1>${logoOli()}</h1>` : h`<h1>Campeonatos e Torneios</h1>`}<p>${oli ? AREAS.olimpiadas.sobre : 'Torneios anuais e Olimpíadas Empresariais: faça sua inscrição, monte a equipe e acompanhe cada jogo.'}</p>${oli ? mosaico() : ''}</section><section class="entrada-form">${dentro}</section></main>`;
  }
  const avisoConvite = () => {
    const k = localStorage.getItem('ct-convite'), x = k && DB.porToken(k);
    return x ? h`<p class="nota">Você tem um convite para ${mod(x.c).tipo === 'equipe' ? h`a equipe <b>${x.t.nome}</b>` : 'jogar em dupla'} no <b>${x.c.nome}</b>. Entre ou crie seu cadastro para responder.</p>` : '';
  };
  const telaEntrar = () => abertura(h`<h2>Entrar</h2>${avisoConvite()}
    <form data-form="entrar">${campo('E-mail', cru('<input name="email" type="email" autocomplete="username" required>'))}${campo('Senha', cru('<input name="senha" type="password" autocomplete="current-password" required>'))}<p class="erro" role="alert"></p><button class="b cheio">Entrar</button></form>
    <p class="linhas"><a href="#/senha">Esqueci minha senha</a><a href="#/cadastro">Criar cadastro</a></p>
    ${DB.real ? h`<div class="demo"><p><b>Versão em teste.</b> Ainda não envie atestados nem dados de outras pessoas. Para só conhecer o aplicativo, <a href="?demo">abra a demonstração</a>.</p></div>` : h`<div class="demo"><p><b>Versão de demonstração.</b> Pessoas e resultados são fictícios e ficam só neste navegador.</p><button class="b claro" data-ac="demo" data-id="urafael">Ver como associado</button><button class="b claro" data-ac="demo" data-id="uadmin">Ver como administrador</button></div>`}`);
  const telaCadastro = () => abertura(h`<h2>Criar cadastro</h2>${avisoConvite()}
    <form data-form="cadastro">${campo('Nome completo', cru('<input name="nome" autocomplete="name" required>'))}
    <div class="dois">${campo('Data de nascimento', cru(`<input name="nasc" type="date" max="${DB.dia(0)}" min="1920-01-01" required>`))}${campo('Matrícula', cru('<input name="matricula" autocomplete="off" required>'))}</div>
    ${campo('E-mail', cru('<input name="email" type="email" autocomplete="username" required>'), 'Você vai usar este e-mail para entrar.')}
    ${campo('Crie uma senha', cru('<input name="senha" type="password" autocomplete="new-password" required>'), 'Pelo menos 8 caracteres, com maiúscula, minúscula, número e símbolo.')}
    ${campo('Repita a senha', cru('<input name="senha2" type="password" autocomplete="new-password" required>'))}
    <p class="erro" role="alert"></p><button class="b cheio">Criar cadastro</button></form>
    <p class="nota">${DB.real ? 'Seus dados são usados para organizar os torneios. Os outros participantes veem só o seu nome.' : 'Nesta demonstração, não use uma senha que você já usa em outro lugar.'}</p><p class="linhas"><a href="#/entrar">Já tenho cadastro</a></p>`);
  const telaSenha = () => abertura(DB.real ? h`<h2>Esqueci minha senha</h2><p>Enviamos um link para você criar uma senha nova.</p><form data-form="esqueci">${campo('E-mail', cru('<input name="email" type="email" autocomplete="username" required>'))}<p class="erro" role="alert"></p><button class="b cheio">Enviar link</button></form><p class="linhas"><a href="#/entrar">Voltar para entrar</a></p>` : h`<h2>Esqueci minha senha</h2><p>O link para criar uma senha nova vai chegar por e-mail. O envio começa a funcionar quando o aplicativo for ligado ao servidor.</p><p class="linhas"><a href="#/entrar">Voltar para entrar</a></p>`);

  const telaConfirme = t => abertura(h`<h2>Veja seu e-mail</h2><p>${t}</p><p class="nota">Não chegou? Procure no spam e espere alguns minutos.</p><p class="linhas"><a href="#/entrar">Voltar para entrar</a></p>`);
  const telaEspera = u => abertura(u.situacao === 'recusado'
    ? h`<h2>Cadastro não liberado</h2><p>A organização não liberou este cadastro. Se você acha que é engano, fale com a organização.</p><div class="acoes"><button class="b claro" data-ac="sair">Sair</button></div>`
    : h`<h2>Cadastro em análise</h2><p>${u.nome.split(' ')[0]}, recebemos seu cadastro. A organização vai conferir seus dados antes de liberar o acesso.</p>${avisoEspera()}<p class="nota">Volte mais tarde e entre com seu e-mail e senha.</p><div class="acoes"><button class="b" data-ac="conferir">Conferir agora</button><button class="b claro" data-ac="sair">Sair</button></div>`);
  const avisoEspera = () => localStorage.getItem('ct-convite') ? h`<p class="nota">Seu convite fica guardado: ele aparece assim que o acesso for liberado.</p>` : '';
  /* código no celular, para administradores */
  function telaCodigo(u) {
    const f = DB.codigoNovo(), form = h`<form data-form="codigo">${campo('Código de 6 números', cru('<input name="codigo" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,7}" maxlength="7" required>'))}<p class="erro" role="alert"></p><button class="b cheio">Confirmar</button></form>`, sair = h`<p class="linhas"><button class="texto" data-ac="sair">Sair</button></p>`;
    if (DB.temCodigo()) return abertura(h`<h2>Código do celular</h2><p>Abra o aplicativo autenticador e digite o código de <b>Campeonatos e Torneios</b>.</p>${form}<p class="nota">Trocou ou perdeu o celular? Fale com quem cuida do sistema.</p>${sair}`);
    if (!f) return abertura(h`<h2>Proteja sua conta</h2><p>${u.nome.split(' ')[0]}, administradores veem dados pessoais e atestados. Por isso, além da senha, você vai usar um código que aparece no seu celular.</p><p>Instale antes o <b>Microsoft Authenticator</b> ou o <b>Google Authenticator</b>.</p><div class="acoes"><button class="b cheio" data-ac="preparar-codigo">Já tenho o aplicativo</button></div>${sair}`);
    return abertura(h`<h2>Ligue ao seu celular</h2><ol class="passos"><li>No aplicativo autenticador, toque em adicionar conta (<b>+</b>). Se ele perguntar o tipo, escolha <b>Outra</b>.</li><li>Aponte a câmera para este desenho.<img class="qr" src="${f.qr}" width="200" height="200" alt="Código QR para o aplicativo autenticador"><details><summary>Estou no próprio celular</summary><p><a href="${f.uri}">Abrir no autenticador</a>. Se não abrir, copie esta chave e cole no aplicativo:</p><p class="link">${f.segredo}</p><button class="b claro" data-ac="copiar" data-v="${f.segredo}" data-msg="Chave copiada.">Copiar chave</button></details></li><li>Digite o código que apareceu.</li></ol>${form}<p class="nota">Não mostre este desenho nem a chave a ninguém.</p>${sair}`);
  }
  const camposSenha = () => h`${campo('Senha nova', cru('<input name="senha" type="password" autocomplete="new-password" required>'), 'Pelo menos 8 caracteres, com maiúscula, minúscula, número e símbolo.')}${campo('Repita a senha', cru('<input name="senha2" type="password" autocomplete="new-password" required>'))}`;
  const telaNovaSenha = () => h`${voltar('#/perfil', 'escura')}<h1>Criar senha nova</h1><form class="estreito" data-form="nova-senha">${camposSenha()}<p class="erro" role="alert"></p><button class="b">Salvar senha</button></form>`;

  /* ---------- cartões ---------- */
  function cartaoCamp(c) {
    const i = DB.etapaAtual(c), e = c.etapas[i], s = DB.situacao(c, i);
    return h`<a class="camp" href="#/c/${c.id}" style="--piso:${mod(c).piso}">${arte(c)}<span class="camp-mod">${mod(c).nome}, ${c.categoria.toLowerCase()}</span><strong>${c.nome}</strong>
      <span class="camp-pe">${selo(s)}<span>${c.porEtapas ? `Etapa ${e.n} de ${c.etapas.length}, ${fdata(e.data)}` : s === 'aberta' ? `Até ${fdata(e.inscAte)}` : unid(c, e.equipes.length)}</span></span></a>`;
  }
  function placar(c, j, l) {
    if (!j.r) return '';
    if (mod(c).placar === 'vencedor') return j.w === j[l] ? h`<em class="venceu">venceu</em>` : '';
    const p = j.r['p' + l];
    return h`<b class="num">${j.r[l]}${p !== undefined && p !== null ? h`<small> (${p})</small>` : ''}</b>`;
  }
  function jogo(c, i, j, o) {
    o = o || {};
    const e = c.etapas[i], adm = eu().admin && j.pronto;
    const lado = l => {
      const id = j[l], ok = id !== undefined && id !== R.BYE;
      return h`<span class="time ${j.w && j.w === id ? 'ganhou' : ''} ${j.w && j.w !== id ? 'perdeu' : ''} ${ok && minha(DB.equipe(e, id)) ? 'meu' : ''} ${ok ? '' : 'espera'}"><span>${ok ? nEq(c, e, id) : j['r' + l]}</span>${placar(c, j, l)}</span>`;
    };
    const inf = j.info || {}, quando = [fdata(inf.data), inf.hora, inf.local].filter(Boolean).join(', ');
    const fase = o.fase ? `, ${j.lado === 'R' ? j.fase : j.rodada.toLowerCase()}` : '';
    const corpo = h`<span class="jogo-cab"><span>Jogo ${j.n}${fase}</span>${adm && h`<span class="lancar">${j.r ? 'Editar' : 'Lançar'}</span>`}</span>${lado('a')}${lado('b')}${quando && h`<span class="jogo-pe">${quando}</span>`}`;
    return adm ? h`<button class="jogo" data-ac="jogo" data-c="${c.id}" data-i="${i}" data-k="${j.k}">${corpo}</button>` : h`<div class="jogo">${corpo}</div>`;
  }

  /* ---------- início ---------- */
  function meus() {
    const u = eu(), conv = DB.convitesDe(u), meus = [], prox = [];
    DB.doEvento(area()).forEach(c => c.etapas.forEach((e, i) => {
      const s = DB.situacao(c, i); if (s === 'fim') return;
      e.equipes.forEach(t => {
        if (!minha(t)) return;
        if (t.rep === u.id || t.membros.some(m => m.st === 'ok' && DB.meusPids(u).includes(m.pid))) meus.push({ c, e, i, t, s });
        if (s === 'jogo') R.montar(e).jogos.forEach(j => { if (!j.oculto && !j.r && (j.a === t.id || j.b === t.id)) prox.push({ c, i, j }); });
      });
    }));
    const q = p => (p.j.info.data || '9') + (p.j.info.hora || '');
    prox.sort((a, b) => q(a).localeCompare(q(b)));
    return h`${conv.length ? h`<section><h2>Responda seus convites</h2>${conv.map(cartaoConvite)}</section>` : ''}
      ${prox.length ? h`<section><h2>Seus próximos jogos</h2><div class="grade-jogos">${prox.slice(0, 4).map(p => h`<div><a class="sobre" href="#/c/${p.c.id}/${p.i}">${p.c.nome}</a>${jogo(p.c, p.i, p.j, { fase: 1 })}</div>`)}</div></section>` : ''}
      ${meus.length ? h`<section><h2>Suas inscrições</h2><ul class="lista">${meus.map(x => h`<li><a href="#/equipe/${x.c.id}/${x.i}/${x.t.id}"><span><b>${DB.nomeEquipe(x.c, x.t)}</b><small>${x.c.nome}${x.c.porEtapas ? `, etapa ${x.e.n}` : ''}</small></span>${situEquipe(x.c, x.t)}</a></li>`)}</ul></section>` : ''}`;
  }
  function telaInicio() {
    const abertos = DB.doEvento(area()).filter(c => DB.situacao(c, DB.etapaAtual(c)) === 'aberta');
    return h`<h1>Olá, ${eu().nome.split(' ')[0]}</h1>${meus()}
      <section><h2>Inscrições abertas</h2>${abertos.length ? h`<div class="camps">${abertos.map(cartaoCamp)}</div>` : vazio('Nenhuma inscrição aberta agora. Os próximos torneios aparecem aqui.')}</section>`;
  }
  const situEquipe = (c, t) => {
    const p = t.membros.filter(m => m.st === 'pend').length;
    return p ? h`<span class="selo s-pend">Aguardando ${p}</span>` : mod(c).tipo === 'dupla' && DB.ocupados(t) < 2 ? h`<span class="selo s-pend">Falta a dupla</span>` : h`<span class="selo s-ok">Confirmada</span>`;
  };
  function telaCamps() {
    const l = DB.doEvento(area()), oli = area() === 'olimpiadas';
    const sec = (t, f) => { const x = l.filter(c => DB.situacao(c, DB.etapaAtual(c)) === f); return x.length ? h`<section><h2>${t}</h2><div class="camps">${x.map(cartaoCamp)}</div></section>` : ''; };
    return h`<h1>${oli ? 'Torneios das Olimpíadas' : 'Campeonatos e torneios'}</h1>${l.length ? [sec('Em andamento', 'jogo'), sec('Inscrições abertas', 'aberta'), sec('Aguardando sorteio', 'fechada'), sec('Encerrados', 'fim')] : vazio('Ainda não há campeonatos.', eu().admin && h`<a class="b" href="${oli ? '#/' : '#/novo'}">${oli ? 'Escolher a modalidade' : 'Criar campeonato'}</a>`)}`;
  }

  /* ---------- convites ---------- */
  function cartaoConvite(x) {
    const r = DB.pessoa(x.t.rep);
    return h`<div class="convite"><p><b>${r ? DB.curto(r.nome) : 'A organização'}</b> convidou você para ${mod(x.c).tipo === 'equipe' ? h`a equipe <b>${x.t.nome}</b>` : 'formar dupla'} no <b>${x.c.nome}</b>${x.c.porEtapas ? `, etapa ${x.e.n}` : ''}.</p><div class="acoes"><a class="b" href="#/convite/${x.t.token}">Responder</a><button class="b claro" data-ac="recusar" data-k="${x.t.token}">Recusar</button></div></div>`;
  }
  const telaConvites = () => { const l = DB.convitesDe(eu()); return h`<h1>Convites</h1>${l.length ? l.map(cartaoConvite) : vazio('Nenhum convite pendente. Quando alguém chamar você ou um dependente, aparece aqui.')}`; };
  function escolhaPessoas(u, e, menos, marcados) {
    return h`<fieldset class="escolha"><legend>Quem vai participar?</legend>${DB.meusPids(u).map(p => {
      const x = DB.pessoa(p), o = DB.ondeJoga(e, p, menos);
      return h`<label class="${o ? 'fora' : ''}"><input type="checkbox" name="pid" value="${p}" ${cru(o ? 'disabled' : marcados.includes(p) ? 'checked' : '')}><span><b>${p === u.id ? 'Você' : x.nome}</b><small>${o ? 'Já está em outra inscrição' : p === u.id ? x.nome : 'Dependente'}</small></span></label>`;
    })}<button type="button" class="texto" data-ac="novo-dep">Adicionar dependente</button></fieldset>`;
  }
  function telaConvite(k) {
    const u = eu(), x = DB.porToken(k);
    if (!x) return h`<h1>Convite não encontrado</h1>${vazio('Este link não vale mais. Peça um novo a quem convidou você.')}`;
    const { c, e, i, t } = x, vagas = DB.vagasPara(c, t, u), r = DB.pessoa(t.rep), ps = DB.meusPids(u);
    const meus = t.membros.filter(m => m.st === 'ok' && ps.includes(m.pid)), alvo = t.membros.filter(m => m.st === 'pend' && ps.includes(m.pid)).map(m => m.pid);
    const verT = h`<a class="b" href="#/c/${c.id}/${i}">Ver torneio</a>`;
    let corpo;
    if (u.admin) corpo = vazio('Você está como administrador. Convites são respondidos por associados.', verT);
    else if (e.sorteio) corpo = vazio('O sorteio já foi feito. Fale com a organização.', verT);
    else if (meus.length && !alvo.length) corpo = vazio('Você já está confirmado.', verT);
    else if (vagas < 1) corpo = vazio('Não há mais vagas.', verT);
    else corpo = h`<form data-form="aceitar" data-k="${k}">${escolhaPessoas(u, e, t.id, alvo.length ? alvo : [u.id])}<p class="nota">${vagas === 1 ? 'Há 1 vaga: escolha você ou um dependente.' : `Há ${vagas} vagas. Você pode entrar sozinho, levar dependentes ou inscrever só um dependente.`}</p><p class="erro" role="alert"></p><div class="acoes"><button class="b">Aceitar convite</button><button type="button" class="b claro" data-ac="recusar" data-k="${k}">Recusar</button></div></form>`;
    return h`${faixa(c, e)}<h2>${mod(c).tipo === 'equipe' ? `Equipe ${t.nome}` : 'Convite para dupla'}</h2><p>Enviado por ${r ? r.nome : 'organização'}.</p>${corpo}`;
  }

  /* ---------- inscrição ---------- */
  /* diz na hora como a inscrição vai se chamar */
  function dicaPais(c, e, texto) {
    const x = DB.proximoPais(c, e, texto); if (!x) return 'Se o país já tiver inscrição, a numeração segue sozinha.';
    return x.cheio ? `${x.pais} já tem ${x.tem} de ${c.porPais} vagas neste torneio.` : mod(c).tipo === 'individual' ? `Vai competir por ${x.pais}.` : `A inscrição vai se chamar ${x.pais} ${x.num}.`;
  }
  function telaInscrever(c, i) {
    const u = eu(), e = c.etapas[i], m = mod(c), oli = c.evento === 'olimpiadas';
    if (DB.situacao(c, i) !== 'aberta' && !u.admin) return h`${faixa(c, e)}${vazio('As inscrições deste torneio estão encerradas.', h`<a class="b" href="#/c/${c.id}">Ver torneio</a>`)}`;
    const marc = u.admin || DB.ondeJoga(e, u.id) ? [] : [u.id];
    return h`${faixa(c, e)}<h2>${m.tipo === 'equipe' ? 'Inscrever equipe' : m.tipo === 'dupla' ? 'Inscrever dupla' : 'Fazer inscrição'}</h2>
    <form data-form="inscrever" data-c="${c.id}" data-i="${i}">${oli ? h`${campo('País ou equipe', h`<input name="nome" id="pais" list="paises" maxlength="24" autocomplete="off" data-c="${c.id}" data-i="${i}" required>`, h`<span id="dica-pais" aria-live="polite">${dicaPais(c, e, '')}</span>`)}<datalist id="paises">${DB.paises().map(p => h`<option value="${p}">`)}</datalist>` : m.tipo === 'equipe' ? campo('Nome da equipe', cru('<input name="nome" maxlength="30" required>'), u.admin ? 'Depois de criar, adicione os atletas pela busca.' : 'Você será o representante e poderá convidar os atletas.') : ''}
    ${!u.admin ? escolhaPessoas(u, e, null, marc) : m.tipo === 'equipe' ? '' : h`${campo('Quem vai participar?', cru('<input name="busca" list="pessoas" autocomplete="off" required>'), 'Digite e escolha o nome do associado.')}<datalist id="pessoas">${DB.s.usuarios.filter(x => DB.joga(x) && DB.liberado(x)).map(x => h`<option value="${x.nome}">`)}</datalist>`}
    ${m.tipo === 'equipe' && !u.admin ? h`<p class="nota">Se você só vai representar a equipe, desmarque seu nome.</p>` : m.tipo === 'dupla' && !u.admin ? h`<p class="nota">Marque uma pessoa e convide a dupla no próximo passo, ou marque duas.</p>` : ''}
    <p class="erro" role="alert"></p><button class="b">${m.tipo === 'individual' ? 'Confirmar inscrição' : 'Continuar'}</button></form>`;
  }
  const linkDe = t => location.origin + location.pathname + (DB.real ? '' : location.search) + '#/convite/' + t.token;
  const textoConvite = (c, e, t) => `Você foi convidado para ${mod(c).tipo === 'equipe' ? `a equipe ${t.nome}` : 'formar dupla'} no ${c.nome}${c.porEtapas ? `, etapa ${e.n}` : ''}. Aceite por aqui: ${linkDe(t)}`;
  function resumoAtleta(n) {
    return n ? [n.gol && pl(n.gol, 'gol', 'gols'), n.ponto && pl(n.ponto, 'ponto', 'pontos'), n.destaque && pl(n.destaque, 'destaque', 'destaques'), n.amarelo && pl(n.amarelo, 'amarelo', 'amarelos'), n.vermelho && pl(n.vermelho, 'vermelho', 'vermelhos')].filter(Boolean).join(', ') : '';
  }
  function telaEquipe(c, i, t) {
    const u = eu(), e = c.etapas[i], m = mod(c), dono = u.admin || t.rep === u.id, pode = dono && (DB.situacao(c, i) === 'aberta' || u.admin) && !e.sorteio && !c.sim, vagas = c.max - DB.ocupados(t), d = h`data-c="${c.id}" data-i="${i}" data-t="${t.id}"`;
    const num = {}; DB.numeros(e).atletas.forEach(a => { if (a.t === t.id) num[a.m] = a; });
    const sus = suspensos(c, R.montar(e)).fora;
    const ST = { ok: h`<span class="selo s-ok">Confirmado</span>`, pend: h`<span class="selo s-pend">Aguardando</span>`, nao: h`<span class="selo s-nao">Recusou</span>` };
    const jogos = u.admin && e.sorteio ? R.montar(e).jogos.filter(j => !j.oculto && (j.a === t.id || j.b === t.id)) : [];
    const pend = t.membros.filter(x => x.st === 'pend');
    return h`${faixa(c, e)}<h2>${DB.nomeEquipe(c, t)}</h2><p>${m.tipo === 'individual' ? '' : `${DB.ocupados(t)} de ${c.max} vagas preenchidas. `}${m.tipo === 'equipe' && DB.pessoa(t.rep) ? `Representante: ${DB.pessoa(t.rep).nome}.` : ''}</p>
      ${t.membros.length ? h`<ul class="lista">${t.membros.map((x, ix) => {
        const p = x.pid && DB.pessoa(x.pid), sub = p && p.dep ? `Dependente de ${DB.curto(p.resp.nome)}` : x.st === 'pend' && !x.pid ? x.email || 'Convite por link' : resumoAtleta(num[x.pid]);
        return h`<li><div><span><b>${DB.nomeMembro(x)}</b>${sub && h`<small>${sub}</small>`}${sus[t.id + x.pid] ? h`<small class="suspenso">Suspenso no próximo jogo</small>` : ''}</span>${e.sorteio && x.st === 'ok' ? '' : ST[x.st]}${pode && m.tipo !== 'individual' ? h`<button class="icone" data-ac="tirar" ${d} data-ix="${ix}" aria-label="Remover ${DB.nomeMembro(x)}">${ic('x')}</button>` : ''}</div></li>`;
      })}</ul>` : vazio('A equipe ainda não tem atletas.')}
      ${jogos.length ? h`<section><h3>Jogos da equipe</h3><p class="nota">Toque em um jogo para lançar placar, gols e cartões.</p><div class="grade-jogos">${jogos.map(j => jogo(c, i, j, { fase: 1 }))}</div></section>` : ''}
      ${pode && vagas > 0 && m.tipo !== 'individual' ? h`<section class="bloco"><h3>${m.tipo === 'dupla' ? 'Escolha a dupla' : 'Adicionar atletas'}</h3>
        ${campo('Buscar por nome', h`<input id="busca" type="search" autocomplete="off" ${d}>`, 'Digite pelo menos 3 letras.')}<div id="achados" aria-live="polite"></div>
        <details><summary>Não achei a pessoa, quero convidar</summary><form data-form="convidar" ${d}><div class="dois">${campo('Nome', cru('<input name="nome" required>'))}${campo('E-mail', cru('<input name="email" type="email">'), 'Opcional se for mandar o link pelo WhatsApp.')}</div><p class="erro" role="alert"></p><button class="b claro">Reservar vaga</button></form></details></section>` : ''}
      ${pode && m.tipo !== 'individual' && (vagas > 0 || pend.length) ? h`<section class="bloco"><h3>Link de convite</h3><p>Quem abrir entra, ou cria o cadastro, e aceita a vaga.</p><p class="link">${linkDe(t)}</p><div class="acoes"><button class="b" data-ac="copiar" data-v="${linkDe(t)}">Copiar link</button><a class="b claro" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(textoConvite(c, e, t))}">Enviar no WhatsApp</a><a class="b claro" href="mailto:${pend.filter(x => x.email).map(x => encodeURIComponent(x.email)).join(',')}?subject=${encodeURIComponent('Convite: ' + c.nome)}&body=${encodeURIComponent(textoConvite(c, e, t))}">Enviar por e-mail</a></div></section>` : ''}
      <div class="acoes fim"><a class="b claro" href="#/c/${c.id}/${i}">Ver torneio</a>${pode ? h`<button class="texto perigo" data-ac="cancelar" ${d}>Cancelar inscrição</button>` : ''}</div>`;
  }

  /* ---------- campeonato ---------- */
  function faixa(c, e) {
    const i = c.etapas.indexOf(e), etapa = c.porEtapas && e, rota = location.hash.split('/')[1];
    const pai = rota === 'convite' ? '#/convites' : rota === 'equipe' || rota === 'inscrever' ? `#/c/${c.id}/${i}/inscritos` : etapa ? `#/c/${c.id}/etapas` : DB.eventoDe(c) === 'olimpiadas' ? `#/modalidade/${mod(c).base || c.modalidade}` : '#/campeonatos';
    return h`<div class="faixa" style="--piso:${mod(c).piso}">${arte(c)}${c.sim && rota === 'c' ? h`<button class="volta" data-ac="sim-sair">${ic('volta')}Sair da simulação</button>` : voltar(pai)}<span class="camp-mod">${mod(c).nome}, ${c.categoria.toLowerCase()}</span><h1>${c.nome}</h1><p>${etapa ? `Etapa ${e.n}, ` : ''}${e ? `${fdata(e.data)}, ` : `${pl(c.etapas.length, 'etapa', 'etapas')}, `}${c.local}</p>${c.sim ? h`<span class="selo s-sim">Simulação</span>` : e && selo(DB.situacao(c, i))}</div>`;
  }
  const abas = (c, pre, l, at) => h`<nav class="abas" aria-label="Seções do torneio">${l.map(([k, t]) => h`<a href="#/c/${c.id}/${pre}${k}" ${aqui(k === at)}>${t}</a>`)}</nav>`;
  function campeao(c, e, m) {
    if (!m || !m.campeao) return '';
    const v = m.ordem[1], t = m.ordem[2], tres = t && m.lugar[t] === 3;
    return h`<div class="campeao">${ic('taca')}<div><span>${{ dupla: 'Dupla campeã', individual: 'Campeão', equipe: 'Equipe campeã' }[mod(c).tipo]}</span><strong>${nEq(c, e, m.campeao)}</strong>${v && h`<small>2º ${nEq(c, e, v)}${tres ? h`<br>3º ${nEq(c, e, t)}` : ''}</small>`}</div></div>`;
  }
  function telaCamp(c, a) {
    const u = eu();
    if (c.porEtapas && !/^\d+$/.test(a[0] || '')) {
      const ab = [['ranking', 'Ranking'], ['etapas', 'Etapas']]; if (u.admin) ab.push(['ajustes', 'Ajustes']);
      const at = ab.some(x => x[0] === a[0]) ? a[0] : 'ranking', i = DB.etapaAtual(c);
      return h`${faixa(c)}${DB.situacao(c, i) === 'aberta' && !u.admin ? chamada(c, i) : ''}${abas(c, '', ab, at)}${at === 'ranking' ? telaRanking(c) : at === 'etapas' ? telaEtapas(c) : g.Admin.ajustes(c)}`;
    }
    const i = Math.min(+a[0] || 0, c.etapas.length - 1), e = c.etapas[i], m = R.montar(e), eqp = mod(c).tipo === 'equipe', l = [];
    if (m) {
      const s = e.cfg.sistema, semJ = R.semJogos(s), unica = s !== 'rodizio' && !semJ && m.grupos.length === 1;
      if (unica) l.push(['chave', 'Chave']);
      else if (!semJ) { l.push(['grupos', s !== 'rodizio' ? 'Grupos' : m.grupos.length > 1 ? 'Grupos e jogos' : 'Tabela e jogos']); if (m.finais) l.push(['finais', 'Fase final']); }
      if (!semJ && s !== 'rodizio') l.push(['jogos', 'Jogos']);
      if (!eqp || m.completo || semJ) l.push(['colocacao', 'Colocação']);
      if (s === 'chegada') l.push(['largada', 'Largada']);
      if (eqp && mod(c).placar !== 'vencedor') l.push(['numeros', 'Destaques']);
    }
    l.push(['inscritos', nomeUnid(c)]);
    if (u.admin) l.unshift(['gerenciar', 'Gerenciar']);
    const at = l.some(x => x[0] === a[1]) ? a[1] : a[1] === 'jogos' && l.some(x => x[0] === 'grupos') ? 'grupos' : l[0][0];
    const T = {
      gerenciar: () => g.Admin.gerenciar(c, i, m), inscritos: () => telaInscritos(c, i),
      chave: () => h`<p class="nota">${R.SISTEMAS[e.cfg.sistema].texto}</p>${chave(c, i, m.jogos)}`,
      grupos: () => grupos(c, i, m), finais: () => chave(c, i, m.finais), jogos: () => listaJogos(c, i, m), colocacao: () => colocacao(c, i, m), numeros: () => numeros(c, e),
      largada: () => h`<p class="nota">Ordem sorteada para a largada.</p><ol class="coloc">${e.sorteio.grupos[0].map((id, k) => h`<li class="${minha(DB.equipe(e, id)) ? 'meu' : ''}"><b class="num">${k + 1}</b><span>${nEq(c, e, id)}</span></li>`)}</ol>`
    };
    return h`${faixa(c, e)}${c.sim ? g.Admin.faixaSim(c, m) : ''}${DB.situacao(c, i) === 'aberta' && !u.admin ? chamada(c, i) : ''}${at !== 'gerenciar' ? campeao(c, e, m) : ''}${abas(c, i + '/', l, at)}${T[at]()}`;
  }
  function chamada(c, i) {
    const e = c.etapas[i], meu = e.equipes.find(minha), ti = mod(c).tipo;
    return h`<div class="chamada"><p>${c.porEtapas ? `Etapa ${e.n}, ${fdata(e.data)}. ` : ''}Inscrições até <b>${fdata(e.inscAte)}</b>.${c.regras ? ` ${c.regras}` : ''}</p><div class="acoes">${meu ? h`<a class="b" href="#/equipe/${c.id}/${i}/${meu.id}">Ver minha inscrição</a>` : ''}<a class="b ${meu ? 'claro' : ''}" href="#/inscrever/${c.id}/${i}">${meu ? 'Nova inscrição' : ti === 'equipe' ? 'Inscrever equipe' : ti === 'dupla' ? 'Inscrever dupla' : 'Fazer inscrição'}</a></div></div>`;
  }
  function telaInscritos(c, i) {
    const e = c.etapas[i]; if (!e.equipes.length) return vazio('Ninguém se inscreveu ainda.');
    return h`<p>${unid(c, e.equipes.length)}</p><ul class="lista colunas">${e.equipes.map(t => h`<li class="${minha(t) ? 'meu' : ''}"><a href="#/equipe/${c.id}/${i}/${t.id}"><span><b>${DB.nomeEquipe(c, t)}</b>${mod(c).tipo === 'equipe' ? h`<small>${pl(DB.ocupados(t), 'atleta', 'atletas')}</small>` : t.pais && mod(c).tipo === 'dupla' ? h`<small>${DB.pessoasDe(t)}</small>` : ''}</span>${e.sorteio ? '' : situEquipe(c, t)}</a></li>`)}</ul>`;
  }
  function chave(c, i, jogos) {
    const vis = jogos.filter(j => !j.oculto);
    const bl = (l, t, n) => {
      const x = vis.filter(j => l.includes(j.lado)); if (!x.length) return '';
      const cols = [...new Set(x.map(j => j.rodada))];
      return h`<section class="chave-bloco">${t && h`<h3>${t}</h3>`}${n && h`<p class="nota">${n}</p>`}<div class="chave" tabindex="0" role="group" aria-label="${t || 'Chave'}, role para o lado">${cols.map(r => h`<div class="coluna"><h4>${r}</h4><div>${x.filter(j => j.rodada === r).map(j => jogo(c, i, j))}</div></div>`)}</div></section>`;
    };
    return vis.some(j => j.lado === 'P' || j.lado === 'F')
      ? h`${bl(['V'], 'Invictos', 'Quem perde aqui cai para a repescagem.')}${bl(['P'], 'Repescagem', 'Quem perde aqui está fora.')}${bl(['F'], 'Final')}`
      : h`${bl(['V'], '')}${bl(['T'], '')}`;
  }
  /* jogos de um grupo, em linhas alinhadas: número, um lado, placar, outro lado */
  function listaDoGrupo(c, i, x) {
    const e = c.etapas[i], adm = eu().admin, v = mod(c).placar === 'vencedor';
    const caixa = (j, l) => h`<i class="${j.w && j.w === j[l] ? 'v' : ''}">${!j.r ? '' : v ? (j.w === j[l] ? 'V' : 'D') : j.r[l]}</i>`;
    const lado = (j, l) => h`<span class="lado-${l} ${j.w && j.w === j[l] ? 'ganhou' : ''} ${minha(DB.equipe(e, j[l])) ? 'meu' : ''}">${nEq(c, e, j[l])}</span>`;
    return h`<ol class="partidas">${x.jogos.map(j => {
      const f = j.info || {}, q = f.hora ? [fdata(f.data), f.hora, f.local !== c.local && f.local].filter(Boolean).join(', ') : '';
      const corpo = h`<b class="num">Jogo ${j.n}</b>${lado(j, 'a')}<span class="caixas">${caixa(j, 'a')}<em>x</em>${caixa(j, 'b')}</span>${lado(j, 'b')}${q && h`<small>${q}</small>`}`;
      return h`<li class="${j.r ? 'feito' : ''}">${adm ? h`<button data-ac="jogo" data-c="${c.id}" data-i="${i}" data-k="${j.k}">${corpo}</button>` : h`<div>${corpo}</div>`}</li>`;
    })}</ol>`;
  }
  function grupos(c, i, m) {
    const e = c.etapas[i], F = e.cfg.final, G = m.grupos.length, base = F ? Math.floor(F / G) : 1, emp = mod(c).pts[1] > 0, pc = mod(c).placar;
    if (e.cfg.sistema !== 'rodizio') return m.grupos.map(x => h`<h2>${x.nome}</h2>${chave(c, i, x.jogos)}`);
    const th = (t, s) => h`<th><abbr title="${t}">${s}</abbr></th>`;
    return h`${F ? h`<p class="nota">${R.textoClassificacao(G, F)}</p>` : ''}${eu().admin ? h`<p class="nota">Chame os jogos pelo número, na ordem que quiser. Toque no jogo para lançar o resultado.</p>` : ''}<div class="quadros">${m.grupos.map(x => h`<section class="grupo quadro"><h3>${x.nome}</h3>${listaDoGrupo(c, i, x)}<div class="rola"><table><thead><tr><th>#</th><th class="esq">Equipe</th>${th('Pontos', 'P')}${th('Jogos', 'J')}${th('Vitórias', 'V')}${emp && th('Empates', 'E')}${th('Derrotas', 'D')}${th({ gols: 'Saldo de gols', sets: 'Saldo de sets', pontos: 'Saldo de pontos', vencedor: 'Saldo' }[pc], 'S')}</tr></thead><tbody>${x.tabela.map((t, p) => h`<tr class="${p < base ? 'passa' : ''} ${minha(DB.equipe(e, t.id)) ? 'meu' : ''}"><td>${p + 1}</td><td class="esq">${nEq(c, e, t.id)}</td><td><b>${t.P}</b></td><td>${t.J}</td><td>${t.V}</td>${emp && h`<td>${t.E}</td>`}<td>${t.D}</td><td>${t.SG > 0 ? '+' : ''}${t.SG}</td></tr>`)}</tbody></table></div></section>`)}</div>${e.cfg.pts.length > 3 ? h`<p class="nota">Vitória vale ${pl(e.cfg.pts[0], 'ponto', 'pontos')}. Se o jogo for ao set decisivo, o vencedor ganha ${e.cfg.pts[3]} e o perdedor ${e.cfg.pts[4]}.</p>` : ''}<p class="nota">Desempate: vitórias, saldo, ${{ gols: 'gols marcados', sets: 'sets vencidos', pontos: 'pontos marcados', vencedor: 'vitórias' }[pc]} e ordem do sorteio.</p>`;
  }
  function listaJogos(c, i, m) {
    const v = m.jogos.filter(j => !j.oculto), fs = [...new Set(v.map(j => j.rodada))], e = c.etapas[i];
    const meus = v.filter(j => [j.a, j.b].some(id => id && minha(DB.equipe(e, id))));
    return h`${meus.length ? h`<section><h3>Seus jogos</h3><div class="grade-jogos">${meus.map(j => jogo(c, i, j, { fase: 1 }))}</div></section>` : ''}${fs.map(r => h`<section><h3>${r}</h3><div class="grade-jogos">${v.filter(j => j.rodada === r).map(j => h`<div>${m.grupos.length > 1 && j.grupo !== undefined ? h`<span class="sobre">${j.fase}</span>` : ''}${jogo(c, i, j)}</div>`)}</div></section>`)}`;
  }
  function colocacao(c, i, m) {
    const e = c.etapas[i], vivos = m.N - m.ordem.length;
    return h`${vivos ? h`<p class="nota">${e.cfg.sistema === 'chegada' ? m.completo ? `${unid(c, vivos)} sem colocação, porque não ${vivos === 1 ? 'completou' : 'completaram'}.` : `${unid(c, vivos)} ainda na prova.` : `${unid(c, vivos)} ainda na disputa. Quem sai primeiro ocupa a última colocação.`}</p>` : ''}${m.ordem.length ? h`<ol class="coloc">${m.ordem.map(id => h`<li class="l${m.lugar[id]} ${minha(DB.equipe(e, id)) ? 'meu' : ''}"><b class="num">${m.lugar[id]}º</b><span>${nEq(c, e, id)}</span>${(c.porEtapas || c.evento === 'olimpiadas') && h`<em>${pl(R.pontosDoLugar(m.lugar[id], c.ranking, c.resto), 'ponto', 'pontos')}</em>`}</li>`)}</ol>` : ''}`;
  }
  function numeros(c, e) {
    const x = DB.numeros(e), p = { pontos: 'ponto', sets: 'destaque' }[mod(c).placar] || 'gol';
    const nm = a => { const z = DB.pessoa(a.m); return z ? DB.curto(z.nome) : 'Atleta'; };
    const a = x.atletas.filter(y => y[p]).sort((m, n) => n[p] - m[p]).slice(0, 10), k = x.atletas.filter(y => y.amarelo || y.vermelho).sort((m, n) => n.vermelho - m.vermelho || n.amarelo - m.amarelo), d = x.equipes.slice().sort((m, n) => m.GC / m.J - n.GC / n.J).slice(0, 5);
    if (!a.length && !k.length && !d.length) return vazio('Os destaques aparecem depois do primeiro resultado.');
    const bl = (t, l, n) => h`<section class="grupo"><h3>${t}</h3>${n && h`<p class="nota">${n}</p>`}${l.length ? h`<ol class="rank">${l}</ol>` : h`<p class="nota">Nada registrado.</p>`}</section>`;
    const fut = mod(c).placar === 'gols', sus = suspensos(c, R.montar(e)).fora;
    return h`<div class="grupos">${bl({ gol: 'Artilharia', ponto: 'Cestinhas', destaque: 'Melhores em quadra' }[p], a.map(y => h`<li><span><b>${nm(y)}</b><small>${nEq(c, e, y.t)}</small></span><b class="num">${y[p]}</b></li>`))}
      ${bl('Cartões', k.map(y => h`<li><span><b>${nm(y)}</b><small>${nEq(c, e, y.t)}</small>${sus[y.t + y.m] ? h`<small class="suspenso">Suspenso no próximo jogo</small>` : ''}</span><span class="cartoes">${y.amarelo ? h`<i class="am" title="Amarelos">${y.amarelo}</i>` : ''}${y.vermelho ? h`<i class="vm" title="Vermelhos">${y.vermelho}</i>` : ''}</span></li>`), fut && `${R.AMARELOS} amarelos acumulados ou 1 vermelho deixam o atleta fora do próximo jogo. Ao completar ${R.AMARELOS} amarelos, a contagem recomeça.`)}
      ${mod(c).placar === 'gols' ? bl('Melhor defesa', d.map(y => h`<li><span><b>${nEq(c, e, y.t)}</b><small>Gols sofridos em ${pl(y.J, 'jogo', 'jogos')}</small></span><b class="num">${y.GC}</b></li>`)) : ''}</div>`;
  }

  /* ---------- torneio por etapas ---------- */
  function telaRanking(c) {
    const l = DB.ranking(c), u = eu(), ps = u.admin ? [] : DB.meusPids(u);
    if (!l.length) return vazio('O ranking começa depois da primeira etapa.');
    const feitas = c.etapas.filter((e, i) => DB.situacao(c, i) === 'fim').length;
    const cel = x => !x ? h`<td class="sem">–</td>` : h`<td class="${x.l < 4 ? 'p' + x.l : ''}" title="${x.l}º lugar">${x.p}</td>`;
    return h`<ol class="podio">${l.slice(0, 3).map((x, k) => h`<li class="d${k + 1}"><b class="num">${x.pos}º</b><strong>${DB.curto(x.nome)}</strong><span>${x.total} pontos</span></li>`)}</ol>
      <p class="nota">${feitas} de ${c.etapas.length} etapas concluídas. Ranking individual. Desempate por títulos e vice-campeonatos.</p><p class="leg"><span><i class="p1"></i>Campeão da etapa</span><span><i class="p2"></i>Vice</span><span><i class="p3"></i>3º lugar</span></p>
      <div class="rola ranking" tabindex="0" role="group" aria-label="Ranking completo, role para o lado"><table><thead><tr><th>#</th><th class="esq fixa">Jogador</th><th>Total</th>${c.etapas.map(e => h`<th><abbr title="Etapa ${e.n}">E${e.n}</abbr></th>`)}</tr></thead><tbody>${l.map(x => h`<tr class="${ps.includes(x.pid) ? 'meu' : ''}"><td>${x.pos}</td><th scope="row" class="esq fixa">${DB.curto(x.nome)}</th><td class="tot">${x.total}</td>${c.etapas.map((e, i) => cel(x.et[i]))}</tr>`)}</tbody></table></div>`;
  }
  function telaEtapas(c) {
    return h`<ol class="etapas">${c.etapas.map((e, i) => {
      const s = DB.situacao(c, i), m = R.montar(e);
      return h`<li><a href="#/c/${c.id}/${i}" class="${s === 'fim' ? 'feita' : ''}"><b class="num">${e.n}</b><span><small>${fdata(e.data)}</small>${m && m.campeao ? h`<strong>${ic('taca')}${nEq(c, e, m.campeao)}</strong>` : h`<strong class="leve">${s === 'breve' ? 'Inscrições em breve' : unid(c, e.equipes.length)}</strong>`}</span>${s !== 'fim' && s !== 'breve' ? selo(s) : ''}</a>${eu().admin && c.etapas.length > 1 ? h`<button class="icone" data-ac="excluir-etapa" data-c="${c.id}" data-i="${i}" aria-label="Excluir etapa ${e.n}">${ic('lixo')}</button>` : ''}</li>`;
    })}</ol>${eu().admin ? h`<button class="b claro" data-ac="nova-etapa" data-c="${c.id}">Adicionar etapa</button>` : ''}`;
  }

  /* ---------- perfil ---------- */
  const docs = p => h`${p.docs.length ? h`<ul class="lista">${p.docs.map(d => h`<li><div><span><b>${d.nome}</b><small>${d.tipo}, enviado em ${fdata(d.em)}${d.aberto ? `. Aberto pela organização em ${fdata(d.aberto)}` : ''}</small>${d.st === 'analise' ? g.Atestado.listaAchados(d, true) : ''}</span>${DB.real && h`<button class="texto" data-ac="abrir-doc" data-p="${p.id}" data-d="${d.id}">Abrir</button>`}${g.Atestado.selo(g.Atestado.situacao({ docs: [d] }), true)}<button class="icone" data-ac="tirar-doc" data-p="${p.id}" data-d="${d.id}" aria-label="Remover ${d.nome}">${ic('x')}</button></div></li>`)}</ul>` : h`<p class="nota">Nenhum documento enviado.</p>`}<label class="b claro anexar">${ic('clipe')}Anexar atestado<input type="file" accept=".pdf,image/*" data-doc="${p.id}"></label>`;
  const idade = n => { const a = new Date(n + 'T12:00'), b = new Date(); return b.getFullYear() - a.getFullYear() - (b < new Date(b.getFullYear(), a.getMonth(), a.getDate()) ? 1 : 0); };
  function telaPerfil() {
    const u = eu();
    return h`<h1>${u.nome}</h1><p>${u.email}${u.admin ? '' : `, matrícula ${u.matricula}, ${idade(u.nasc)} anos`}</p>
      ${u.admin ? '' : h`<section class="bloco"><h2>Seus documentos</h2>${docs(u)}<p class="nota">${DB.real ? 'Só você e a organização podem abrir estes arquivos.' : 'Nesta demonstração só o nome do arquivo é registrado. O arquivo não sai do seu aparelho.'}</p></section>
      <section class="bloco"><h2>Dependentes</h2>${u.dependentes.length ? u.dependentes.map(d => h`<div class="dep"><div class="dep-cab"><span><b>${d.nome}</b><small>${d.parentesco}, ${idade(d.nasc)} anos</small></span><button class="texto perigo" data-ac="tirar-dep" data-d="${d.id}">Remover</button></div>${docs(d)}</div>`) : h`<p class="nota">Adicione dependentes para inscrevê-los com você.</p>`}<button class="b" data-ac="novo-dep">Adicionar dependente</button></section>`}
      ${u.admin && DB.usaCodigo ? h`<section class="bloco"><h2>Código do celular</h2><p>Ligado. Ele é pedido toda vez que você entra.</p><button class="b claro" data-ac="trocar-celular">Trocar de celular</button></section>` : ''}
      <div class="acoes fim"><button class="b claro" data-ac="sair">Sair</button>${DB.real ? h`<a href="#/nova-senha">Trocar senha</a>` : h`<button class="texto perigo" data-ac="reiniciar">Reiniciar demonstração</button>`}${u.admin || u.dupla ? '' : h`<button class="texto perigo" data-ac="excluir-conta">Excluir minha conta</button>`}</div>`;
  }
  const formExcluirConta = () => h`<h2>Excluir minha conta?</h2><ul class="itens"><li>Seu cadastro, seus dependentes e os atestados são apagados.</li><li>Inscrições em torneios sem sorteio são canceladas. Se a equipe tiver outros atletas, um deles vira o representante.</li><li>Nos torneios já sorteados, os jogos ficam e seu nome é trocado por "Atleta removido".</li></ul><p><b>Não dá para voltar atrás.</b></p><form data-form="excluir-conta">${DB.real ? campo('Digite sua senha para confirmar', cru('<input name="senha" type="password" autocomplete="current-password" required>')) : ''}<p class="erro" role="alert"></p><div class="acoes"><button class="b perigoso">Excluir minha conta</button><button type="button" class="b claro" data-ac="fechar">Voltar</button></div></form>`;
  const formDep = () => h`<h2>Adicionar dependente</h2><form data-form="dependente">${campo('Nome completo', cru('<input name="nome" required>'))}<div class="dois">${campo('Data de nascimento', cru(`<input name="nasc" type="date" max="${DB.dia(0)}" min="1920-01-01" required>`))}${campo('Parentesco', cru('<select name="parentesco"><option>Filho(a)</option><option>Cônjuge</option><option>Enteado(a)</option><option>Pai ou mãe</option><option>Outro</option></select>'))}</div><p class="erro" role="alert"></p><div class="acoes"><button class="b">Adicionar dependente</button><button type="button" class="b claro" data-ac="fechar">Cancelar</button></div></form>`;

  g.T = { ARTE, voltar, area, logoOli, mosaico, esporte, telaEscolha, h, cru, $, ic, fdata, pl, mod, suspensos, eu, nEq, unid, campo, vazio, selo, jogo, docs, idade, cartaoCamp, moldura, telaEntrar, telaCadastro, telaSenha, telaConfirme, telaEspera, telaCodigo, telaNovaSenha, dicaPais, telaInicio, meus, telaCamps, telaConvites, telaConvite, telaInscrever, telaEquipe, telaCamp, telaPerfil, formDep, formExcluirConta };
})(window);
