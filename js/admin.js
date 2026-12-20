/* Telas do administrador: painel, criação, formato, sorteio e lançamento de resultados. */
(function (g) {
  'use strict';
  const R = g.Regras, DB = g.DB, { h, cru, $, ic, fdata, pl, mod, suspensos, nEq, unid, campo, vazio, selo, DOC, idade } = g.T;
  const sel = b => cru(b ? 'selected' : ''), mar = b => cru(b ? 'checked' : '');

  /* ---------- painel ---------- */
  function oQueFazer() {
    const acoes = [], oli = g.T.area() === 'olimpiadas';
    DB.doEvento(g.T.area()).forEach(c => {
      const i = DB.etapaAtual(c), e = c.etapas[i], s = DB.situacao(c, i), url = `#/c/${c.id}/${i}/`, n = e.equipes.length, nome = c.nome + (c.porEtapas ? `, etapa ${e.n}` : '');
      if (s === 'fechada') acoes.push([url + 'gerenciar', nome, `${unid(c, n)}, inscrições encerradas`, 'Fazer sorteio']);
      if (s === 'aberta') acoes.push([url + 'gerenciar', nome, `${unid(c, n)}, inscrições até ${fdata(e.inscAte)}`, 'Ver inscrições']);
      if (s === 'jogo') { const j = R.montar(e).jogos.filter(j => !j.oculto && j.pronto && !j.r).length; acoes.push([url + (R.semJogos(e.cfg.sistema) ? 'gerenciar' : 'jogos'), nome, R.semJogos(e.cfg.sistema) ? 'Em andamento' : pl(j, 'jogo sem resultado', 'jogos sem resultado'), 'Lançar resultados']); }
    });
    if (oli && !acoes.length) return '';
    return h`<section><h2>O que fazer agora</h2>${acoes.length ? h`<ul class="lista">${acoes.map(([u, n, t, b]) => h`<li><a href="${u}"><span><b>${n}</b><small>${t}</small></span><span class="faz">${b}</span></a></li>`)}</ul>` : vazio('Nenhum campeonato ativo.')}${oli ? '' : h`<p><a class="b" href="#/novo">Criar campeonato</a></p>`}</section>`;
  }
  function painel() {
    const pend = docsPendentes();
    return h`<h1>Painel</h1>${aprovar()}${oQueFazer()}
      <section><h2>Atestados para conferir</h2>${pend.length ? h`<ul class="lista">${pend.slice(0, 5).map(linhaDoc)}</ul>${pend.length > 5 ? h`<p><a href="#/associados">Ver todos os ${pend.length}</a></p>` : ''}` : vazio('Nenhum atestado pendente.')}</section>`;
  }
  const novos = () => DB.s.usuarios.filter(u => u.situacao === 'pendente');
  const aprovar = () => { const l = novos(); return l.length ? h`<section><h2>Cadastros para aprovar</h2><ul class="lista">${l.map(u => h`<li><div class="quebra"><span><b>${u.nome}</b><small>Matrícula ${u.matricula}, ${idade(u.nasc)} anos, ${u.email}</small></span><button class="b mini" data-ac="cadastro" data-id="${u.id}" data-st="ok">Aprovar</button><button class="texto perigo" data-ac="cadastro" data-id="${u.id}" data-st="recusado">Recusar</button></div></li>`)}</ul></section>` : ''; };
  const docsPendentes = () => DB.s.usuarios.flatMap(u => [{ p: u, id: u.id }, ...u.dependentes.map(d => ({ p: d, id: d.id }))]).flatMap(x => x.p.docs.filter(d => d.st === 'analise').map(d => ({ ...x, d })));
  const linhaDoc = x => h`<li><div><span><b>${x.p.nome}</b><small>${x.d.nome}, ${fdata(x.d.em)}</small></span>${DB.real && h`<button class="texto" data-ac="abrir-doc" data-p="${x.id}" data-d="${x.d.id}">Abrir</button>`}<button class="b claro mini" data-ac="doc" data-st="ok" data-p="${x.id}" data-d="${x.d.id}">Aprovar</button><button class="texto perigo" data-ac="doc" data-st="nao" data-p="${x.id}" data-d="${x.d.id}">Recusar</button></div></li>`;

  function associados() {
    const l = DB.s.usuarios.filter(u => u.admin || u.situacao !== 'pendente').sort((a, b) => a.nome.localeCompare(b.nome)), pend = docsPendentes();
    const at = p => { const d = p.docs[p.docs.length - 1]; return d ? h`<span class="selo ${DOC[d.st][0]}">${DOC[d.st][1]}</span>` : h`<span class="leve">Sem atestado</span>`; };
    return h`<h1>Associados</h1>${aprovar()}${pend.length ? h`<section><h2>Atestados para conferir</h2><ul class="lista">${pend.map(linhaDoc)}</ul></section>` : ''}
      <section><h2>${pl(l.length, 'pessoa cadastrada', 'pessoas cadastradas')}</h2>${campo('Buscar', cru('<input type="search" id="filtro" autocomplete="off">'), 'Nome, matrícula ou e-mail.')}
      <div class="rola"><table class="pessoas"><thead><tr><th class="esq">Nome</th><th class="esq">Opções</th><th class="esq">Perfil</th><th class="esq">Matrícula</th><th class="esq">Idade</th><th class="esq">E-mail</th><th class="esq">Dependentes</th><th class="esq">Atestado</th></tr></thead><tbody>${l.map(u => h`<tr data-busca="${DB.norm(u.nome + ' ' + u.matricula + ' ' + u.email)}"><td class="esq"><b>${u.nome}</b></td><td class="esq"><button class="texto" data-ac="pessoa" data-id="${u.id}" aria-label="Editar ${u.nome}">Editar</button></td><td class="esq">${u.situacao === 'recusado' ? h`<span class="selo s-nao">Bloqueado</span>` : PERFIL[DB.tipoPerfil(u)][0]}</td><td class="esq">${u.matricula}</td><td class="esq">${idade(u.nasc)}</td><td class="esq">${u.email}</td><td class="esq">${u.dependentes.map(d => d.nome).join(', ') || '–'}</td><td class="esq">${at(u)}</td></tr>`)}</tbody></table></div></section>${DB.real ? h`<section><h2>Atestados abertos</h2><p class="nota">Cada vez que um administrador abre um atestado, fica registrado quem foi e quando.</p><p><button class="b claro" data-ac="aberturas">Ver registros</button></p></section>` : ''}<section><h2>Relatório de atestados</h2><p class="nota">Todas as pessoas cadastradas: quem entregou, quem falta e a situação de cada uma.</p><div class="acoes"><button class="b claro" data-ac="baixar" data-r="atestados">PDF</button><button class="b claro" data-ac="baixar" data-r="atestados-x">Excel</button></div></section>`;
  }
  const PERFIL = {
    associado: ['Associado', 'Faz inscrições, joga e vê só os próprios dados.'],
    admin: ['Administrador', 'Cria torneios, lança resultados e vê os dados de todos. Não se inscreve.'],
    ambos: ['Administrador e associado', 'Administra e também se inscreve e joga. Troca de um para o outro no topo da tela.']
  };
  /* perfil, bloqueio e exclusão de uma pessoa */
  function pessoa(id) {
    const u = DB.s.usuarios.find(x => x.id === id), eu = DB.conta().id === id, tipo = DB.tipoPerfil(u);
    return h`<h2>${u.nome}</h2><p>${u.email}, matrícula ${u.matricula}</p>
      ${u.situacao === 'recusado' ? h`<p class="nota">Esta pessoa está bloqueada. Libere o acesso para escolher o perfil.</p>` : h`<form data-form="perfil" data-id="${id}"><fieldset class="escolha"><legend>Perfil</legend>${Object.entries(PERFIL).map(([k, [n, d]]) => h`<label class="${eu && k === 'associado' ? 'fora' : ''}"><input type="radio" name="tipo" value="${k}" ${mar(k === tipo)} ${cru(eu && k === 'associado' ? 'disabled' : '')}><span><b>${n}</b><small>${eu && k === 'associado' ? 'Só outro administrador pode tirar o seu acesso.' : d}</small></span></label>`)}</fieldset><p class="erro" role="alert"></p><button class="b">Salvar perfil</button></form>`}
      ${eu ? '' : u.admin ? h`<p class="nota">Para bloquear ou excluir, mude antes o perfil para Associado.</p>` : h`<h3>Acesso</h3><div class="acoes">${u.situacao === 'recusado' ? h`<button class="b" data-ac="cadastro" data-id="${id}" data-st="ok">Liberar acesso</button>` : h`<button class="b claro" data-ac="cadastro" data-id="${id}" data-st="recusado">Bloquear acesso</button>`}<button class="b perigoso" data-ac="excluir-pessoa" data-id="${id}">Excluir pessoa</button></div>`}
      <p><button class="texto" data-ac="fechar">Fechar</button></p>`;
  }
  const quando = t => new Date(t).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  const aberturas = l => h`<h2>Atestados abertos</h2>${l.length ? h`<ul class="lista">${l.map(x => h`<li><div><span><b>${x.quem}</b><small>Abriu o atestado de ${x.pessoa} em ${quando(x.em)}</small></span></div></li>`)}</ul>${l.length === 200 ? h`<p class="nota">Aparecem os 200 mais recentes.</p>` : ''}` : vazio('Nenhum administrador abriu atestados ainda.')}<p><button class="b claro" data-ac="fechar">Fechar</button></p>`;

  /* ---------- novo campeonato ---------- */
  function novo() {
    return h`<h1>Criar campeonato</h1><form data-form="novo" class="estreito">
      ${campo('Nome', cru('<input name="nome" maxlength="60" required>'), 'Exemplo: Copa de Futsal 2027')}
      <div class="dois">${campo('Modalidade', h`<select name="modalidade" id="n-mod">${R.ANUAIS.map(k => h`<option value="${k}">${R.MODALIDADES[k].nome}</option>`)}</select>`)}
      ${campo('Categoria', cru('<select name="categoria" required><option value="">Escolha</option><option>Masculino</option><option>Feminino</option><option>Misto / livre</option></select>'))}</div>
      ${campo('Local', cru('<input name="local" maxlength="80" required>'), 'Exemplo: Ginásio principal')}
      <label class="liga"><input type="checkbox" name="porEtapas" id="n-et"><span><b>Torneio por etapas com ranking</b><small>Cada etapa tem inscrição e sorteio próprios e soma pontos no ranking individual.</small></span></label>
      <div class="dois"><div data-se="max">${campo('Máximo de atletas por equipe', cru('<input name="max" type="number" min="1" max="40" value="22" inputmode="numeric">'))}</div>
      <div data-se="etapas" hidden>${campo('Número de etapas', cru('<input name="nEtapas" type="number" min="2" max="24" value="10" inputmode="numeric">'))}</div></div>
      <div class="dois">${campo(cru('<span id="r-data">Data de início</span>'), cru(`<input name="data" type="date" value="${DB.dia(30)}" required>`))}
      <div data-se="unico">${campo('Inscrições até', cru(`<input name="inscAte" type="date" value="${DB.dia(20)}">`))}</div>
      <div data-se="etapas" hidden>${campo('Inscrições fecham quantos dias antes', cru('<input name="antecedencia" type="number" min="0" max="28" value="2" inputmode="numeric">'))}</div></div>
      <p class="nota" data-se="etapas" hidden>As etapas são criadas com um mês de intervalo. As datas podem ser mudadas depois.</p>
      ${campo('Regulamento resumido', cru('<textarea name="regras" rows="3" maxlength="400"></textarea>'), 'Opcional. Aparece para quem vai se inscrever.')}
      <p class="erro" role="alert"></p><button class="b">Publicar campeonato</button></form>`;
  }
  function ajustarNovo(f, mudouMod) {
    const m = R.MODALIDADES[f.modalidade.value], eq = m.tipo === 'equipe';
    if (mudouMod) { f.porEtapas.checked = m.tipo === 'dupla'; f.max.value = m.max; }
    const et = f.porEtapas.checked;
    f.querySelectorAll('[data-se]').forEach(x => x.hidden = { max: !eq, etapas: !et, unico: et }[x.dataset.se]);
    $('#r-data').textContent = et ? 'Data da 1ª etapa' : 'Data de início';
  }

  /* ---------- gerenciar ---------- */
  const rasc = {}; // formato em edição, por campeonato e etapa
  function rascunho(c, i) {
    const k = c.id + i, e = c.etapas[i], n = aptas(c, e, rasc[k] && rasc[k].so).length;
    if (!rasc[k]) rasc[k] = { so: false, ...R.sugestao(n, mod(c).tipo, mod(c).corrida), pts: (e.cfg.pts.length < mod(c).pts.length ? mod(c).pts : e.cfg.pts).slice() };
    return rasc[k];
  }
  const aptas = (c, e, so) => e.equipes.filter(t => !so || DB.completa(c, t));
  function gerenciar(c, i, m) {
    const e = c.etapas[i], s = DB.situacao(c, i), d = h`data-c="${c.id}" data-i="${i}"`;
    const pontos = c.evento !== 'olimpiadas' || c.sim ? '' : h`<details class="bloco"><summary>Pontos por colocação</summary><form class="estreito" data-form="pontos" data-c="${c.id}"><p>Quantos pontos cada colocação vale no quadro das Olimpíadas.</p>${camposPontos(c)}<label class="liga"><input type="checkbox" name="todos" checked><span><b>Usar em todas as modalidades</b><small>Desmarque para valer só neste torneio.</small></span></label><p class="erro" role="alert"></p><button class="b">Salvar pontuação</button></form></details>`;
    const pe = h`${pontos}<div class="acoes fim">${c.sim ? '' : !c.porEtapas ? h`<button class="texto perigo" data-ac="excluir" ${d}>Excluir campeonato</button>` : c.etapas.length > 1 ? h`<button class="texto perigo" data-ac="excluir-etapa" ${d}>Excluir etapa ${e.n}</button>` : ''}</div>`;
    const simular = h`<section class="bloco"><h2>Simulação</h2><p>Veja como ficam o sorteio, os jogos e a classificação antes de valer. Nada é salvo e os associados não veem.</p><div class="acoes"><button class="b claro" data-ac="simular" ${d}>Simular sorteio</button></div></section>`;
    if (s === 'breve') return h`<section class="bloco"><h2>Etapa ${e.n}</h2><p>As inscrições abrem quando a etapa ${e.n - 1} for sorteada.</p>${datas(c, i)}</section>${simular}${pe}`;
    if (m) return h`${R.semJogos(e.cfg.sistema) ? quadroSaida(c, i, m) : ''}<section class="bloco"><h2>Sorteio realizado</h2><p>${unid(c, m.N)}, ${R.SISTEMAS[e.cfg.sistema].nome.toLowerCase()}${m.grupos.length > 1 ? `, ${R.composicao(m.N, m.grupos.length)}` : ''}${e.cfg.final ? `, fase final desde ${R.FASES[e.cfg.final].toLowerCase()}` : ''}.</p>
      <div class="acoes">${!R.semJogos(e.cfg.sistema) ? h`<a class="b" href="#/c/${c.id}/${i}/${e.cfg.sistema === 'rodizio' ? 'grupos' : 'jogos'}">Lançar resultados</a>${m.finais ? h`<a class="b claro" href="#/c/${c.id}/${i}/finais">Fase final</a>` : ''}` : ''}<button class="b claro" data-ac="rever" ${d}>Rever sorteio</button><button class="texto perigo" data-ac="desfazer" ${d}>Desfazer sorteio</button></div></section>${g.Relatorios.quadro(c, i, m)}${pe}`;
    const conf = e.equipes.filter(t => DB.completa(c, t)).length, n = e.equipes.length;
    const rel = g.Relatorios.quadro(c, i, m);
    if (c.sim) return formato(c, i);
    return h`<section class="bloco"><h2>Inscrições</h2><p><b class="num grande">${n}</b> ${unid(c, n).replace(/^\d+ /, '')}, ${n === conf ? 'todas com presença confirmada' : `${n - conf} com confirmação pendente`}.</p>
      <div class="acoes"><button class="b ${s === 'aberta' ? '' : 'claro'}" data-ac="inscricoes" ${d}>${s === 'aberta' ? 'Encerrar inscrições' : 'Reabrir inscrições'}</button><a class="b claro" href="#/inscrever/${c.id}/${i}">Inscrever ${{ equipe: 'equipe', dupla: 'dupla', individual: mod(c).chegada ? 'participante' : 'jogador' }[mod(c).tipo]}</a></div>${datas(c, i)}</section>
      ${s === 'aberta' ? h`<p class="nota">Para o sorteio de verdade, encerre as inscrições. O formato e o botão de sortear aparecem aqui.</p>` : formato(c, i)}${rel}${simular}${pe}`;
  }
  function datas(c, i) {
    const e = c.etapas[i];
    return h`<details><summary>Mudar datas</summary><form data-form="datas" data-c="${c.id}" data-i="${i}"><div class="dois">${campo('Data', cru(`<input type="date" name="data" value="${e.data}" required>`))}${campo('Inscrições até', cru(`<input type="date" name="inscAte" value="${e.inscAte}" required>`))}</div><p class="erro" role="alert"></p><button class="b claro">Salvar datas</button></form></details>`;
  }
  function formato(c, i) {
    const e = c.etapas[i], f = rascunho(c, i), n = aptas(c, e, f.so).length, conf = aptas(c, e, true).length, erro = R.validar(n, f), d = h`data-c="${c.id}" data-i="${i}"`;
    const elim1 = f.sistema !== 'rodizio' && f.grupos === 1 && !R.semJogos(f.sistema), comp = f.grupos <= n / 2 ? R.composicao(n, f.grupos) : '';
    const op = (k, v, t, sub) => h`<label class="opcao"><input type="radio" name="${k}" value="${v}" ${mar(String(f[k]) === String(v))}><span><b>${t}</b>${sub && h`<small>${sub}</small>`}</span></label>`;
    return h`<form class="bloco" data-form="formato" ${d}><h2>Formato da disputa</h2>
      ${conf < e.equipes.length ? h`<fieldset><legend>Quem entra no sorteio</legend><div class="opcoes">${op('so', false, `Todas as inscrições (${e.equipes.length})`)}${op('so', true, `Só as confirmadas (${conf})`)}</div></fieldset>` : ''}
      <fieldset><legend>Sistema de disputa</legend><div class="opcoes">${R.sistemasDe(mod(c)).map(k => op('sistema', k, R.SISTEMAS[k].nome, R.SISTEMAS[k].texto))}</div>${f.sistema === 'chegada' ? h`<p class="nota">O sorteio define a ordem de largada. Na hora da prova, você toca em quem chegou.</p>` : ''}</fieldset>
      ${R.semJogos(f.sistema) ? '' : h`<fieldset><legend>Quantos grupos?</legend><div class="passo"><button type="button" data-ac="grupos" data-n="-1" ${d} aria-label="Menos grupos" ${cru(f.grupos < 2 ? 'disabled' : '')}>−</button><output class="num">${f.grupos}</output><button type="button" data-ac="grupos" data-n="1" ${d} aria-label="Mais grupos" ${cru((f.grupos + 1) * 2 > n ? 'disabled' : '')}>+</button><p>${f.grupos === 1 ? (f.sistema === 'rodizio' ? `Grupo único com ${n}` : `Chave única com ${n}`) : comp}</p></div></fieldset>`}
      ${R.semJogos(f.sistema) || elim1 ? '' : h`<fieldset><legend>A fase final começa em</legend><div class="opcoes curtas">${f.grupos === 1 ? op('final', 0, 'Sem fase final', 'Campeão por pontos') : ''}${[16, 8, 4, 2].filter(x => !R.validar(n, { ...f, final: x })).map(x => op('final', x, R.FASES[x], `${x} classificados`))}</div>${f.final && !erro ? h`<p class="nota">${R.textoClassificacao(f.grupos, f.final)}${f.final > 2 ? ` Fases: ${[16, 8, 4, 2].filter(x => x <= f.final).map(x => R.FASES[x].toLowerCase()).join(', ')}.` : ''}</p>` : ''}</fieldset>`}
      ${(f.final >= 4 && !elim1) || (elim1 && f.sistema === 'simples' && n >= 4) ? h`<label class="liga"><input type="checkbox" name="terceiro" ${mar(f.terceiro)}><span><b>Disputa de 3º lugar</b></span></label>` : ''}
      ${f.sistema === 'rodizio' ? h`<fieldset><legend>Pontos por jogo</legend><div class="${f.pts.length > 3 ? 'dois' : 'tres'}">${['Vitória', 'Empate', 'Derrota', 'Vitória no set decisivo', 'Derrota no set decisivo'].map((t, k) => k === 1 && !mod(c).pts[1] || k >= f.pts.length ? '' : campo(t, cru(`<input type="number" name="p${k}" min="0" max="9" value="${f.pts[k]}" inputmode="numeric">`)))}</div>${f.pts.length > 3 ? h`<p class="nota">Set decisivo é quando o jogo termina por um set de diferença, como 3 a 2 ou 2 a 1.</p>` : ''}</fieldset>` : ''}
      ${repetidos(c, i, f)}<p class="erro" role="alert">${erro}</p><button class="b grande-b" ${cru(erro ? 'disabled' : '')}>Confirmar ${unid(c, n)} e sortear</button></form>`;
  }
  /* avisa quando há mais inscrições de um país do que grupos para separar */
  function repetidos(c, i, f) {
    if (R.semJogos(f.sistema) || (f.grupos === 1 && f.sistema === 'rodizio')) return '';
    const e = c.etapas[i], q = {}; aptas(c, e, f.so).forEach(t => { const k = DB.paisDe(c, t); (q[k] = q[k] || { n: 0, nome: t.pais || t.nome.replace(/\s*\d+$/, '') }).n++; });
    const l = Object.values(q).filter(x => x.n > 1), demais = f.grupos > 1 ? l.filter(x => x.n > f.grupos) : []; if (!l.length) return '';
    return demais.length ? h`<p class="nota"><b>Atenção:</b> ${demais.map(x => `${x.nome} tem ${x.n} inscrições`).join(', ')}, mais do que os ${f.grupos} grupos. Aumente os grupos para que não se repitam na mesma chave.</p>`
      : h`<p class="nota">${f.grupos > 1 ? 'Inscrições do mesmo país ou equipe caem em grupos diferentes.' : 'Inscrições do mesmo país ou equipe ficam o mais longe possível na chave.'}</p>`;
  }
  function mudouFormato(f, alvo) {
    const c = DB.camp(f.dataset.c), i = +f.dataset.i, r = rascunho(c, i), k = alvo.name;
    if (k === 'so') r.so = alvo.value === 'true'; else if (k === 'sistema') r.sistema = alvo.value; else if (k === 'final') r.final = +alvo.value; else if (k === 'terceiro') r.terceiro = alvo.checked;
    else if (/^p\d$/.test(k)) { r.pts[+k[1]] = Math.max(0, +alvo.value || 0); return false; }
    acertar(c, i); return true;
  }
  function mudarGrupos(c, i, n) { const r = rascunho(c, i); r.grupos = Math.max(1, r.grupos + n); acertar(c, i); }
  /* se a fase final escolhida não cabe mais, usa a maior que couber até as quartas */
  function acertar(c, i) {
    const r = rascunho(c, i), n = aptas(c, c.etapas[i], r.so).length;
    while (r.grupos > 1 && r.grupos * 2 > n) r.grupos--;
    if (R.semJogos(r.sistema) || (r.sistema !== 'rodizio' && r.grupos === 1)) { r.final = 0; return; }
    if (r.grupos > 1 && !r.final || R.validar(n, r)) r.final = [4, 8, 2, 16].find(x => !R.validar(n, { ...r, final: x })) || 0;
  }
  /* ordem de chegada: marca do 1º em diante e encerra quando alguém não completa */
  function quadroChegada(c, i, m) {
    const e = c.etapas[i], d = h`data-c="${c.id}" data-i="${i}"`, n = e.saidas.length, faltam = e.sorteio.grupos[0].filter(id => !m.lugar[id]).sort((a, b) => nEq(c, e, a).localeCompare(nEq(c, e, b)));
    return h`<section class="bloco"><h2>${m.completo ? 'Prova encerrada' : 'Quem chegou agora?'}</h2>${m.completo ? h`<p>${mod(c).tipo === 'individual' ? 'Campeão' : mod(c).tipo === 'dupla' ? 'Dupla campeã' : 'Equipe campeã'}: <b>${nEq(c, e, m.campeao)}</b>.</p>` : h`<p>O próximo a chegar fica em <b>${n + 1}º lugar</b>.</p><div class="saidas">${faltam.map(id => h`<button data-ac="saiu" data-t="${id}" ${d}>${nEq(c, e, id)}</button>`)}</div>`}
      ${n ? h`<div class="acoes">${e.cfg.fim ? h`<button class="b claro" data-ac="encerrar" ${d}>Reabrir prova</button>` : h`<button class="b claro" data-ac="voltou" ${d}>Desfazer última chegada (${nEq(c, e, e.saidas[n - 1])})</button>${m.completo ? '' : h`<button class="b" data-ac="encerrar" data-fim="1" ${d}>Encerrar prova</button>`}`}</div>${m.completo ? '' : h`<p class="nota">Encerre quando os que faltam não vão completar. Eles ficam sem colocação.</p>`}` : ''}</section>`;
  }
  function quadroSaida(c, i, m) {
    if (c.etapas[i].cfg.sistema === 'chegada') return quadroChegada(c, i, m);
    const e = c.etapas[i], d = h`data-c="${c.id}" data-i="${i}"`, vivos = e.sorteio.grupos.flat().filter(id => !m.lugar[id]).sort((a, b) => nEq(c, e, a).localeCompare(nEq(c, e, b)));
    return h`<section class="bloco"><h2>${vivos.length ? 'Quem saiu agora?' : 'Disputa encerrada'}</h2>${vivos.length ? h`<p>O próximo a sair fica em <b>${vivos.length}º lugar</b>.</p><div class="saidas">${vivos.map(id => h`<button data-ac="saiu" data-t="${id}" ${d}>${nEq(c, e, id)}</button>`)}</div>` : h`<p>${mod(c).tipo === 'dupla' ? 'Dupla campeã' : 'Campeão'}: <b>${nEq(c, e, m.campeao)}</b>.</p>`}
      ${e.saidas.length ? h`<div class="acoes"><button class="b claro" data-ac="voltou" ${d}>Desfazer última saída (${nEq(c, e, e.saidas[e.saidas.length - 1])})</button></div>` : ''}</section>`;
  }
  const camposPontos = c => h`<div class="pontos">${c.ranking.map((p, i) => campo(`${i + 1}º`, cru(`<input type="number" name="p" min="0" max="999" value="${p}" inputmode="numeric" required>`)))}${campo(`${c.ranking.length + 1}º em diante`, cru(`<input type="number" name="resto" min="0" max="999" value="${c.resto}" inputmode="numeric" required>`))}</div>`;
  function ajustes(c) {
    return h`<form class="bloco estreito" data-form="pontos" data-c="${c.id}"><h2>Pontos por colocação</h2>${camposPontos(c)}<p class="nota">Ao salvar, o ranking de todas as etapas é recalculado.</p><p class="erro" role="alert"></p><button class="b">Salvar pontuação</button></form><div class="acoes fim"><button class="texto perigo" data-ac="excluir" data-c="${c.id}">Excluir torneio</button></div>`;
  }

  /* ---------- simulação ---------- */
  function pedirSim(c, i) {
    const n = c.etapas[i].equipes.length, q = { equipe: 'equipes', dupla: 'duplas', individual: mod(c).chegada ? 'participantes' : 'jogadores' }[mod(c).tipo];
    return h`<div class="j-topo"><h2>Simular sorteio</h2><button class="icone" data-ac="fechar" aria-label="Fechar">${ic('x')}</button></div>
      <form data-form="simular" data-c="${c.id}" data-i="${i}">${campo(`Quantas ${q}?`.replace(/^Quantas (jog|par)/, 'Quantos $1'), cru(`<input name="n" type="number" min="2" max="64" value="${g.Simulacao.sugestao(c, i)}" inputmode="numeric" required>`), n ? `Há ${unid(c, n)} na lista. Se faltar, completo com nomes inventados.` : 'Ainda não há inscritos. A simulação usa nomes inventados.')}
      <p class="erro" role="alert"></p><button class="b">Continuar</button></form>`;
  }
  function faixaSim(c, m) {
    const inv = c.sim.n - c.sim.reais, qm = inv ? ` ${inv === c.sim.n ? 'Todos os nomes são inventados.' : `${pl(inv, 'inscrição tem', 'inscrições têm')} nomes inventados.`}` : '';
    return h`<div class="sim"><p><b>Isto é uma simulação.</b> Nada é salvo.${qm}</p>${!m ? h`<p>Escolha o formato e toque em sortear.</p>` : h`<div class="acoes">${m.completo ? '' : h`<button class="b mini" data-ac="sim-jogar">${c.etapas[0].cfg.sistema === 'saida' ? 'Simular uma saída' : c.etapas[0].cfg.sistema === 'chegada' ? 'Simular uma chegada' : 'Simular próxima rodada'}</button><button class="b claro mini" data-ac="sim-jogar" data-tudo="1">Simular até o fim</button>`}<button class="b claro mini" data-ac="sim-refazer">Sortear de novo</button></div>`}</div>`;
  }

  /* ---------- sorteio ao vivo ---------- */
  let corrida = 0;
  async function animarSorteio(c, i) {
    const tela = $('#sorteio'), e = c.etapas[i], m = R.montar(e), vez = ++corrida, gs = e.sorteio.grupos, calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const espera = ms => new Promise(r => setTimeout(r, ms)), viva = () => vez === corrida && !tela.hidden, N = gs.flat().length, livre = R.semJogos(e.cfg.sistema), blocos = gs.length > 1 || e.cfg.sistema === 'rodizio';
    const antes = document.activeElement;
    tela.style.setProperty('--piso', mod(c).piso); tela.hidden = false; document.body.classList.add('travado'); $('#app').inert = true;
    tela.innerHTML = h`<div class="s-topo"><p>${c.nome}${c.porEtapas ? `, etapa ${e.n}` : ''}</p><button class="b claro" data-ac="pular-sorteio">Pular</button></div><div class="s-meio"><p>Sorteando ${unid(c, N)}</p><div class="s-conta num" aria-live="assertive"></div></div>`;
    $('button', tela).focus();
    tela.pular = () => { corrida++; mostrar(true); };
    const fechar = () => { corrida++; tela.hidden = true; tela.innerHTML = ''; document.body.classList.remove('travado'); $('#app').inert = false; if (antes && antes.isConnected) antes.focus(); };
    tela.fechar = () => { fechar(); const url = `#/c/${c.id}/${i}/${livre ? 'gerenciar' : blocos ? 'grupos' : 'chave'}`; if (location.hash === url) g.App.desenhar(); else location.hash = url; };
    const nome = id => h`<span>${nEq(c, e, id)}</span>`;
    function mostrar(tudo) {
      const cl = tudo ? 'on' : '';
      let corpo;
      if (blocos) corpo = h`<div class="s-grupos">${gs.map((x, k) => h`<section><h3>${m.grupos[k] && gs.length > 1 ? m.grupos[k].nome : 'Grupo único'}</h3><ol>${x.map((id, o) => h`<li class="${cl}" data-o="${o * gs.length + k}">${nome(id)}</li>`)}</ol></section>`)}</div>`;
      else if (livre) corpo = h`<div class="s-grupos uma"><section><h3>${e.cfg.sistema === 'chegada' ? 'Ordem de largada' : 'Ordem sorteada'}</h3><ol>${gs[0].map((id, o) => h`<li class="${cl}" data-o="${o}">${nome(id)}</li>`)}</ol></section></div>`;
      else {
        const pr = m.jogos.filter(j => j.lado === 'V' && j.A.t !== undefined && j.B.t !== undefined && !j.oculto), usados = pr.flatMap(j => [j.a, j.b]), folga = gs[0].filter(id => !usados.includes(id)); let o = 0;
        corpo = h`<div class="s-pares">${pr.map(j => h`<div><small>Jogo ${j.n}</small><p class="${cl}" data-o="${o++}">${nome(j.a)}</p><p class="${cl}" data-o="${o++}">${nome(j.b)}</p></div>`)}</div>${folga.length ? h`<div class="s-folga"><h3>Entram na 2ª rodada</h3><ul>${folga.map(id => h`<li class="${cl}" data-o="${o++}">${nome(id)}</li>`)}</ul></div>` : ''}`;
      }
      $('.s-meio', tela).className = 's-meio resultado'; $('.s-meio', tela).innerHTML = h`${corpo}`;
      if (tudo) pronto();
    }
    function pronto() { $('.s-topo', tela).innerHTML = h`<p>${c.nome}${c.porEtapas ? `, etapa ${e.n}` : ''}</p><button class="b" data-ac="fechar-sorteio">Ver ${livre ? e.cfg.sistema === 'chegada' ? 'prova' : 'disputa' : blocos ? 'grupos' : 'chave'}</button>`; $('.s-topo button', tela).focus(); }
    if (calmo) { mostrar(true); return; }
    for (let k = 5; k > 0; k--) { const x = $('.s-conta', tela); x.textContent = k; x.classList.remove('bate'); void x.offsetWidth; x.classList.add('bate'); await espera(900); if (!viva()) return; }
    mostrar(false);
    const it = [...tela.querySelectorAll('[data-o]')].sort((a, b) => a.dataset.o - b.dataset.o), passo = Math.max(140, Math.min(650, 9000 / it.length));
    for (const x of it) { await espera(passo); if (!viva()) return; x.classList.add('on'); x.scrollIntoView({ block: 'nearest' }); }
    await espera(500); if (viva()) pronto();
  }

  /* ---------- lançar resultado ---------- */
  let ed = null;
  const EV = { gol: 'Gol', amarelo: 'Amarelo', vermelho: 'Vermelho', destaque: 'Destaque' };
  function abrirJogo(c, i, k) {
    const j = R.montar(c.etapas[i]).jogos.find(x => x.k === k), x = j.info;
    ed = { c, i, j, lado: 'a', d: { a: j.r ? j.r.a : null, b: j.r ? j.r.b : null, pa: j.r ? j.r.pa : null, pb: j.r ? j.r.pb : null, ev: j.r && x.ev ? x.ev.map(v => ({ ...v })) : [], data: x.data || c.etapas[i].data, hora: x.hora || '', local: x.local || c.local } };
    return janelaJogo();
  }
  function janelaJogo() {
    const { c, i, j, d } = ed, e = c.etapas[i], pc = mod(c).placar, na = nEq(c, e, j.a), nb = nEq(c, e, j.b), id = j[ed.lado], t = DB.equipe(e, id);
    const cab = h`<div class="j-topo"><h2>Jogo ${j.n}</h2><button class="icone" data-ac="fechar" aria-label="Fechar">${ic('x')}</button></div><p class="nota">${j.lado === 'R' ? j.fase : `${j.fase}, ${j.rodada.toLowerCase()}`}</p>`;
    const onde = h`<details ${cru(d.hora ? '' : '')}><summary>Data, hora e local</summary><div class="dois">${campo('Data', cru(`<input type="date" data-jg="data" value="${d.data}">`))}${campo('Hora', cru(`<input type="time" data-jg="hora" value="${d.hora}">`))}</div>${campo('Local', h`<input data-jg="local" value="${d.local}">`)}<button class="b claro" data-ac="jg-agenda">Salvar só a agenda</button></details>`;
    const pe = h`<p class="erro" role="alert" id="jg-erro"></p><div class="acoes"><button class="b" data-ac="jg-salvar">Salvar resultado</button>${g.Relatorios.temSumula(c) ? h`<button class="b claro" data-ac="baixar" data-r="sumula" data-c="${c.id}" data-i="${i}" data-k="${j.k}">Baixar súmula</button>` : ''}${j.r ? h`<button class="texto perigo" data-ac="jg-limpar">Apagar resultado</button>` : ''}</div>`;
    if (pc === 'vencedor') return h`${cab}<fieldset><legend>Quem venceu?</legend><div class="vence">${[['a', na], ['b', nb]].map(([l, n]) => h`<button type="button" data-ac="jg-vence" data-l="${l}" aria-pressed="${d[l] === 1 ? 'true' : 'false'}">${n}</button>`)}</div></fieldset>${onde}${pe}`;
    const pl1 = (l, n) => h`<div><span>${n}</span><div class="passo"><button type="button" data-ac="jg-mais" data-l="${l}" data-n="-1" aria-label="Menos para ${n}">−</button><input class="num" data-jg="${l}" inputmode="numeric" aria-label="Placar de ${n}" value="${d[l] === null ? '' : d[l]}" placeholder="0"><button type="button" data-ac="jg-mais" data-l="${l}" data-n="1" aria-label="Mais para ${n}">+</button></div></div>`;
    const pen = pc === 'gols' && j.lado !== 'R' && d.a !== null && (d.a || 0) === (d.b || 0);
    const bts = pc === 'gols' ? [['gol', 'Gol', 1], ['amarelo', '', 1], ['vermelho', '', 1]] : pc === 'pontos' ? [['ponto', '+1', 1], ['ponto', '+2', 2], ['ponto', '+3', 3]] : [['destaque', 'Destaque', 1], ['amarelo', '', 1], ['vermelho', '', 1]];
    const mb = t.membros.filter(m => m.st === 'ok' && m.pid), su = suspensos(c, R.montar(e)), sus = j.r ? su.em[j.k] || {} : su.fora;
    if (pc === 'sets' && mod(c).tipo !== 'equipe') return h`${cab}<div class="j-placar">${pl1('a', na)}${pl1('b', nb)}</div><p class="nota">Sets ganhos por cada lado.</p>${onde}${pe}`;
    return h`${cab}<div class="j-placar">${pl1('a', na)}${pl1('b', nb)}</div>
      ${pen ? h`<fieldset><legend>Empate no mata-mata: pênaltis</legend><div class="dois">${campo(na, cru(`<input type="number" min="0" data-jg="pa" value="${d.pa === null || d.pa === undefined ? '' : d.pa}" inputmode="numeric">`))}${campo(nb, cru(`<input type="number" min="0" data-jg="pb" value="${d.pb === null || d.pb === undefined ? '' : d.pb}" inputmode="numeric">`))}</div></fieldset>` : ''}
      <h3>${pc === 'gols' ? 'Gols e cartões' : pc === 'pontos' ? 'Pontos por atleta' : 'Destaques e cartões'}</h3>
      <div class="troca">${[['a', na], ['b', nb]].map(([l, n]) => h`<button type="button" data-ac="jg-lado" data-l="${l}" aria-pressed="${ed.lado === l ? 'true' : 'false'}">${n}</button>`)}</div>
      <ul class="atletas">${mb.map(m => { const n = DB.curto(DB.nomeMembro(m)), q = k => d.ev.filter(v => v.t === id && v.m === m.pid && v.tipo === k).reduce((s, v) => s + (v.q || 1), 0), r = [q('gol') && pl(q('gol'), 'gol', 'gols'), q('ponto') && pl(q('ponto'), 'ponto', 'pontos'), q('destaque') && 'destaque'].filter(Boolean).join(', '); return h`<li><span><b>${n}</b>${sus[id + m.pid] ? h`<small class="suspenso">Suspenso neste jogo</small>` : ''}${r && h`<small>${r}</small>`}</span>${bts.map(([k, x, v]) => h`<button type="button" class="ev ev-${k}" data-ac="jg-ev" data-m="${m.pid}" data-tipo="${k}" data-q="${v}" aria-label="${EV[k] || x + ' ponto'} para ${n}">${x}${!x && q(k) ? q(k) : ''}</button>`)}</li>`; })}</ul>${mb.length ? '' : h`<p class="nota">Esta equipe não tem atletas confirmados.</p>`}
      ${d.ev.length ? h`<h3>Lançamentos</h3><ul class="eventos">${d.ev.map((v, ix) => h`<li><span>${v.tipo === 'ponto' ? `+${v.q}` : EV[v.tipo]}: ${DB.curto((DB.pessoa(v.m) || { nome: 'Atleta' }).nome)} (${nEq(c, e, v.t)})</span><button class="icone" data-ac="jg-tira" data-ix="${ix}" aria-label="Remover lançamento">${ic('x')}</button></li>`)}</ul>` : ''}${onde}${pe}`;
  }
  const marca = t => t === 'gol' || t === 'ponto';
  function somar(l, n) { ed.d[l] = Math.max(0, (ed.d[l] || 0) + n); const o = l === 'a' ? 'b' : 'a'; if (ed.d[o] === null) ed.d[o] = 0; }
  const jg = {
    redesenhar() { const w = $('#janela'), y = w.scrollTop; w.innerHTML = h`<div class="j">${janelaJogo()}</div>`; w.scrollTop = y; },
    campo(x) { const k = x.dataset.jg; if (['a', 'b', 'pa', 'pb'].includes(k)) { const n = x.value.trim() === '' ? null : Math.max(0, parseInt(x.value, 10) || 0); ed.d[k] = n; return k === 'a' || k === 'b'; } ed.d[k] = x.value; return false; },
    mais(l, n) { somar(l, n); jg.redesenhar(); },
    vence(l) { ed.d.a = l === 'a' ? 1 : 0; ed.d.b = l === 'b' ? 1 : 0; jg.redesenhar(); },
    lado(l) { ed.lado = l; jg.redesenhar(); },
    evento(m, tipo, q) { ed.d.ev.push({ t: ed.j[ed.lado], m, tipo, q }); if (marca(tipo)) somar(ed.lado, q); jg.redesenhar(); },
    tira(ix) { const v = ed.d.ev.splice(ix, 1)[0]; if (marca(v.tipo)) somar(v.t === ed.j.a ? 'a' : 'b', -(v.q || 1)); jg.redesenhar(); },
    /* devolve {erro} ou {perde: nº de resultados seguintes que deixam de valer, gravar} */
    preparar(modo) {
      const { c, i, j, d } = ed, e = c.etapas[i], info = { data: d.data, hora: d.hora, local: d.local }; let r;
      if (modo === 'agenda') r = j.r ? { ...j.r, ...info } : info;
      else if (modo === 'limpar') r = info;
      else {
        if (d.a === null && d.b === null) return { erro: mod(c).placar === 'vencedor' ? 'Escolha quem venceu.' : 'Informe o placar.' };
        r = { ok: true, a: d.a || 0, b: d.b || 0, ev: d.ev, ...info };
        if (r.a === r.b) {
          const pc = mod(c).placar;
          if (pc !== 'gols') return { erro: `${mod(c).nome} não tem empate. Confira o placar.` };
          if (j.lado !== 'R') { if (d.pa === null || d.pa === undefined || d.pb === null || d.pb === undefined || d.pa === d.pb) return { erro: 'O jogo está empatado. Informe o resultado dos pênaltis.' }; r.pa = d.pa; r.pb = d.pb; }
        }
      }
      const conta = x => R.montar(x).jogos.filter(y => y.r && y.k !== j.k).length, teste = JSON.parse(JSON.stringify(e));
      teste.res[j.k] = { ...r, ta: j.a, tb: j.b, seq: j.r ? j.r.seq : e.seq + 1 };
      return { perde: conta(e) - conta(teste), gravar: () => DB.lancar(e, j, r) };
    }
  };

  g.Admin = { oQueFazer, pessoa, aberturas, pedirSim, faixaSim, painel, associados, novo, ajustarNovo, gerenciar, rascunho, mudouFormato, mudarGrupos, esquecer: (c, i) => { if (i === undefined) Object.keys(rasc).forEach(k => k.startsWith(c.id) && delete rasc[k]); else delete rasc[c.id + i]; }, ajustes, animarSorteio, abrirJogo, jg };
})(window);
