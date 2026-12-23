/* Navegação e ações. */
(function (g) {
  'use strict';
  const R = g.Regras, DB = g.DB, T = g.T, A = g.Admin, { h, $, campo } = T;
  const jan = $('#janela');

  /* ---------- navegação ---------- */
  function desenhar(topo) {
    const p = location.hash.replace(/^#\/?/, '').split('/').map(x => { try { return decodeURIComponent(x); } catch (e) { return x; } }), r = p[0] || '', u = DB.eu(), app = $('#app');
    if (r === 'convite' && p[1] && !u) localStorage.setItem('ct-convite', p[1]);
    const k = r === 'convite' ? p[1] : u ? null : localStorage.getItem('ct-convite');
    if (DB.real && k && !DB.porToken(k)) DB.verConvite(k).then(x => x && desenhar()).catch(() => {});
    /* a área acompanha o torneio ou o convite que a pessoa abriu */
    const daqui = u && /^(c|inscrever|equipe)$/.test(r) && DB.camp(p[1]), convite = k && DB.porToken(k);
    if (daqui) T.area(DB.eventoDe(daqui)); else if (convite) T.area(DB.eventoDe(convite.c));
    else if (r === 'novo') T.area('anuais'); else if (r === 'modalidade' || r === 'quadro') T.area('olimpiadas');
    else if (u && !T.area() && (k || /^(convites?|c|campeonatos|inscrever|equipe)$/.test(r))) T.area('anuais');
    const escolher = !!u && (r === 'escolher' || (r === '' && !T.area()));
    if (!u) { app.className = 'visitante'; app.innerHTML = r === 'confirme' ? T.telaConfirme('Enviamos uma mensagem para confirmar seu cadastro. Toque no link dela para entrar.') : r === 'link-enviado' ? T.telaConfirme('Se houver cadastro com este e-mail, o link para criar a senha nova chega em instantes.') : r === 'cadastro' ? T.telaCadastro() : r === 'senha' ? T.telaSenha() : T.telaEntrar(); if (topo) scrollTo(0, 0); return; }
    if (!DB.liberado(u) && r !== 'nova-senha') { if (r === 'convite' && p[1]) localStorage.setItem('ct-convite', p[1]); app.className = 'visitante'; app.innerHTML = T.telaEspera(u); if (topo) scrollTo(0, 0); return; }
    if (DB.real && DB.faltaCodigo() && (r !== 'nova-senha' || DB.temCodigo())) { app.className = 'visitante'; app.innerHTML = T.telaCodigo(u); if (topo) scrollTo(0, 0); return; }
    const guardado = localStorage.getItem('ct-convite');
    if (guardado && DB.liberado(u) && r === '') { localStorage.removeItem('ct-convite'); if (!u.admin) { location.hash = '#/convite/' + guardado; return; } }
    if (escolher) { app.className = 'visitante'; app.innerHTML = T.telaEscolha(); if (topo) { scrollTo(0, 0); $('#conteudo').focus({ preventScroll: true }); } return; }
    if (p[1] === 'sim' && !DB.camp('sim')) { location.hash = '#/campeonatos'; return; } // a simulação some ao recarregar
    const c = DB.camp(p[1]), i = +p[2] || 0, e = c && c.etapas[i];
    const some = () => h`<h1>Página não encontrada</h1>${T.vazio('Este endereço não existe ou foi removido.', h`<a class="b" href="#/">Voltar ao início</a>`)}`;
    const adm = f => u.admin ? f() : some();
    const rotas = {
      '': () => T.area() === 'olimpiadas' ? g.Olimpiadas.tela() : u.admin ? A.painel() : T.telaInicio(), entrar: () => { history.replaceState(history.state, '', '#/'); return rotas[''](); }, cadastro: () => rotas.entrar(), senha: () => rotas.entrar(), confirme: () => rotas.entrar(), 'link-enviado': () => rotas.entrar(), 'nova-senha': () => DB.real ? T.telaNovaSenha() : some(),
      campeonatos: T.telaCamps, convites: T.telaConvites, convite: () => T.telaConvite(p[1]), perfil: T.telaPerfil,
      c: () => c ? T.telaCamp(c, p.slice(2)) : some(), inscrever: () => e && !e.sorteio ? T.telaInscrever(c, i) : some(),
      equipe: () => { const t = e && DB.equipe(e, p[3]); return t ? T.telaEquipe(c, i, t) : some(); },
      modalidade: () => R.OLIMPIADAS.includes(p[1]) ? g.Olimpiadas.telaModalidade(p[1]) : some(),
      quadro: () => g.Olimpiadas.telaQuadro(p[1], p[2]),
      atestados: () => g.Atestado.ver(), novo: () => adm(A.novo), associados: () => adm(A.associados)
    };
    app.className = u.admin ? 'dentro adm' : 'dentro';
    app.innerHTML = T.moldura(r, (Object.prototype.hasOwnProperty.call(rotas, r) ? rotas[r] : some)());
    const f = $('form[data-form=novo]'); if (f) A.ajustarNovo(f, true);
    const ab = $('.abas [aria-current]'); if (ab) ab.parentNode.scrollLeft = ab.offsetLeft - 40;
    if (topo) { scrollTo(0, 0); $('#conteudo').focus({ preventScroll: true }); }
  }
  let anterior = '';
  /* trilha das telas visitadas nesta aba, [endereço, área], para o botão Voltar */
  let trilha = [], onde = 0;
  try { trilha = JSON.parse(sessionStorage.getItem('ct-trilha')) || []; } catch (e) { /* começa vazia */ }
  function anotar(area) { trilha[onde] = [location.hash, area]; history.replaceState({ onde }, ''); try { sessionStorage.setItem('ct-trilha', JSON.stringify(trilha)); } catch (e) { /* só perde o histórico */ } }
  const partes = x => x.replace(/^#\/?/, '').split('/');
  /* abas do mesmo torneio e modalidades do quadro contam como uma tela só */
  function tela(x) { const p = partes(x), c = p[0] === 'c' && DB.camp(p[1]); return p[0] === 'c' ? `c/${p[1]}${c && c.porEtapas && /^\d+$/.test(p[2] || '') ? '/' + p[2] : ''}` : p[0] === 'quadro' ? `quadro${R.OLIMPIADAS.includes(p[1]) ? '/uma' : ''}` : p.join('/'); }
  /* formulários já usados e coisas excluídas não servem de volta */
  function serve(x) {
    const p = partes(x), c = DB.camp(p[1]);
    if (/^(inscrever|convite|nova-senha|escolher|entrar|cadastro|senha|confirme|link-enviado)$/.test(p[0])) return false;
    return p[0] === 'c' ? !!c : p[0] === 'equipe' ? !!(c && c.etapas[+p[2]] && DB.equipe(c.etapas[+p[2]], p[3])) : true;
  }
  function voltar(pai, fixo) {
    const aqui = tela(location.hash); let k = onde - 1;
    while (k >= 0 && !(trilha[k] && tela(trilha[k][0]) !== aqui && serve(trilha[k][0]))) k--;
    if (k >= 0 && (!fixo || tela(trilha[k][0]) === tela(pai))) history.go(k - onde); else ir(pai);
  }
  const novaTrilha = () => { trilha = []; anotar(''); };
  addEventListener('hashchange', () => {
    if (jan.open) jan.close();
    const st = history.state;
    if (st && typeof st.onde === 'number') { onde = st.onde; const v = trilha[onde]; if (v && v[0] === location.hash && v[1] && DB.eu()) T.area(v[1]); }
    else { onde++; trilha.length = onde; }
    const base = x => x.split('/').slice(0, 3).join('/'), mesma = base(anterior) === base(location.hash) && /^#\/c\//.test(location.hash); anterior = location.hash;
    desenhar(!mesma); anotar(T.area());
  });
  const ir = u => { if (location.hash === u) desenhar(true); else location.hash = u; };

  /* ---------- avisos e janelas ---------- */
  let tAviso; const aviso = t => { const a = $('#aviso'); a.textContent = t; a.classList.add('on'); clearTimeout(tAviso); tAviso = setTimeout(() => a.classList.remove('on'), 3500); };
  const abrir = x => { jan.innerHTML = h`<div class="j">${x}</div>`; if (!jan.open) jan.showModal(); jan.scrollTop = 0; };
  const fechar = () => jan.close();
  let sim = null, nao = null;
  function perguntar(tit, txt, bt, f, volta) { sim = f; nao = volta || fechar; abrir(h`<h2>${tit}</h2><p>${txt}</p><div class="acoes"><button class="b perigoso" data-ac="sim">${bt}</button><button class="b claro" data-ac="nao">Voltar</button></div>`); }
  jan.addEventListener('click', e => { if (e.target === jan) fechar(); });

  /* ---------- toques ---------- */
  const alvo = d => { const c = DB.camp(d.c), i = +d.i || 0, e = c && c.etapas[i]; return { c, i, e, t: e && d.t ? DB.equipe(e, d.t) : null }; };
  const soAdmin = new Set(['baixar', 'simular', 'sim-sair', 'sim-jogar', 'sim-refazer', 'excluir-etapa', 'nova-etapa', 'inscricoes', 'grupos', 'desfazer', 'excluir', 'saiu', 'voltou', 'encerrar', 'quadro-sim', 'quadro-sair', 'jogo', 'cadastro', 'pessoa', 'excluir-pessoa', 'aberturas', 'conferir-doc', 'recusar-doc', 'filtrar-at', 'trocar-celular']);
  const AC = {
    demo: d => { DB.entrarComo(d.id); depoisDeEntrar(); },
    sair: async () => { g.Simulacao.sair(); const v = subir(); await DB.sair(); localStorage.removeItem('ct-area'); ir('#/'); novaTrilha(); v.then(recolher); },
    voltar: (d, b) => voltar(b.getAttribute('href'), d.fixo),
    'quadro-sim': () => { g.Olimpiadas.simular(); desenhar(); scrollTo(0, 0); aviso('Resultados inventados para a simulação.'); },
    'quadro-sair': () => { g.Olimpiadas.sairSimulacao(); ir('#/quadro'); desenhar(true); },
    area: d => { T.area(d.v); ir(DB.conta() ? '#/' : '#/entrar'); },
    modo: () => { g.Simulacao.sair(); DB.trocarModo(); novaTrilha(); ir('#/'); aviso(DB.eu().admin ? 'Você está como administrador.' : 'Você está como associado.'); },
    'preparar-codigo': async () => { await DB.prepararCodigo(); desenhar(true); },
    'trocar-celular': () => perguntar('Trocar de celular?', 'O código do celular atual deixa de valer, e você configura o novo em seguida. Faça isso com o celular novo na mão.', 'Trocar de celular', async () => { try { await DB.trocarCelular(); } finally { fechar(); } ir('#/'); }),
    'excluir-conta': () => abrir(T.formExcluirConta()),
    pessoa: d => abrir(A.pessoa(d.id)),
    'excluir-pessoa': d => { const u = DB.s.usuarios.find(x => x.id === d.id); perguntar(`Excluir ${u.nome}?`, 'O cadastro, os dependentes e os atestados são apagados. Inscrições em torneios sem sorteio são canceladas; nos já sorteados, o nome vira "Atleta removido". Não dá para voltar atrás.', 'Excluir pessoa', async () => { try { await DB.excluirPessoa(d.id); } finally { fechar(); } desenhar(); aviso('Pessoa excluída.'); }, () => abrir(A.pessoa(d.id))); },
    aberturas: async () => abrir(A.aberturas(await DB.aberturas())),
    reiniciar: () => perguntar('Reiniciar demonstração?', 'Tudo o que você criou neste navegador será apagado e os exemplos voltam ao começo.', 'Reiniciar', () => { DB.reiniciar(); location.hash = '#/entrar'; location.reload(); }),
    fechar, sim: () => { const f = sim; sim = null; return f && f(); }, nao: () => nao && nao(),
    conferir: async () => { if (DB.real) await DB.recarregarAgora(); desenhar(); if (DB.eu() && !DB.liberado(DB.eu())) aviso('Ainda em análise.'); },
    cadastro: d => {
      const u = DB.s.usuarios.find(x => x.id === d.id), fim = async () => { try { await DB.avaliarCadastro(d.id, d.st); } finally { if (jan.open) fechar(); } desenhar(); aviso(d.st === 'ok' ? `${DB.curto(u.nome)} pode usar o aplicativo.` : `${DB.curto(u.nome)} está sem acesso.`); };
      if (d.st === 'ok') return fim();
      perguntar(u.situacao === 'pendente' ? `Recusar ${DB.curto(u.nome)}?` : `Bloquear ${DB.curto(u.nome)}?`, 'A pessoa não consegue mais usar o aplicativo. As inscrições que já existem continuam. Você pode liberar depois em Associados.', u.situacao === 'pendente' ? 'Recusar' : 'Bloquear', fim);
    },
    'novo-dep': () => abrir(T.formDep()),
    'tirar-dep': d => { const u = DB.eu(), x = u.dependentes.find(y => y.id === d.d); if (DB.s.camps.some(c => c.etapas.some(e => e.equipes.some(t => t.membros.some(m => m.pid === x.id && m.st !== 'nao'))))) return aviso('Este dependente está inscrito em um torneio e não pode ser removido.'); perguntar(`Remover ${x.nome}?`, 'Os documentos enviados precisam ser removidos antes.', 'Remover', async () => { try { await DB.removerDependente(x.id); } finally { fechar(); } desenhar(); }); },
    'tirar-doc': d => { const p = DB.pessoa(d.p); if (!p || p.resp.id !== DB.eu().id) return; perguntar('Remover documento?', 'O arquivo é apagado. Não dá para voltar atrás.', 'Remover', async () => { try { await DB.removerDoc(d.p, d.d); } finally { fechar(); } desenhar(); aviso('Documento removido.'); }); },
    'abrir-doc': async d => { const w = open('', '_blank'); try { const l = await DB.linkDoc(d.p, d.d); if (w) { w.opener = null; w.location.replace(l); } else location.href = l; } catch (e) { if (w) w.close(); throw e; } },
    'filtrar-at': d => { g.Atestado.filtrar(d.v); desenhar(); const b = $(`[data-ac=filtrar-at][data-v=${d.v}]`); if (b) b.focus({ preventScroll: true }); },
    /* abre a conferência; se o arquivo ainda não foi lido, lê agora (e a abertura fica registrada) */
    'conferir-doc': async d => {
      const x = DB.pessoa(d.p), doc = x.docs.find(y => y.id === d.d), le = DB.real && !doc.leitura && !doc.emissao;
      abrir(g.Atestado.janela(d.p, d.d, le)); if (!le) return;
      const dona = $('[data-form=conferir-doc]'); let l = null; try { l = await g.Atestado.ler(await DB.baixarDoc(d.p, d.d), x); } catch (e) { if (!(e instanceof DB.Erro)) console.error(e); }
      const f = $('[data-form=conferir-doc]'); if (!jan.open || f !== dona) return; // fechou enquanto lia
      const q = Object.fromEntries(new FormData(f)); doc.leitura = l; abrir(g.Atestado.janela(d.p, d.d));
      const n = $('[data-form=conferir-doc]'); if (q.emissao) n.emissao.value = q.emissao; if (q.aptidao) n.aptidao.value = q.aptidao; $('#at-prazo').textContent = g.Atestado.prazo(n.emissao.value);
    },
    'recusar-doc': d => { const x = DB.pessoa(d.p); perguntar('Recusar este arquivo?', `${DB.curto(x.nome)} vai ver que o arquivo não foi aceito e precisa enviar outro.`, 'Recusar arquivo', async () => { try { await DB.avaliarDoc(d.p, d.d, 'nao'); } finally { fechar(); } desenhar(); aviso('Arquivo recusado.'); }); },
    recusar: async d => { const x = DB.porToken(d.k); if (x) await DB.recusar(x.t, DB.eu()); aviso('Convite recusado.'); ir('#/convites'); },
    copiar: async d => { try { await navigator.clipboard.writeText(d.v); aviso(d.msg || 'Link copiado.'); } catch (e) { aviso('Não deu para copiar. Selecione o texto e copie.'); } },
    add: async d => { const x = alvo(d); await DB.adicionar(x.c, x.i, x.t, { pid: d.p }, DB.eu()); desenhar(); aviso('Convite enviado. A vaga fica aguardando o aceite.'); },
    tirar: async d => { const x = alvo(d); await DB.remover(x.t, +d.ix); desenhar(); aviso('Pessoa removida.'); },
    cancelar: d => { const x = alvo(d); perguntar('Cancelar inscrição?', `${DB.nomeEquipe(x.c, x.t)} sai do torneio.`, 'Cancelar inscrição', async () => { try { await DB.cancelar(x.e, d.t); } finally { fechar(); } ir(`#/c/${d.c}/${d.i}/inscritos`); aviso('Inscrição cancelada.'); }); },
    'nova-etapa': async d => { await DB.novaEtapa(DB.camp(d.c)); desenhar(); aviso('Etapa adicionada.'); },
    'excluir-etapa': d => {
      const { c, i, e } = alvo(d), n = e.equipes.length, seg = c.etapas.length > i + 1;
      const oque = DB.temResultado(e) ? 'As inscrições, o sorteio e os resultados desta etapa serão apagados, e os pontos dela saem do ranking.' : e.sorteio ? 'As inscrições e o sorteio desta etapa serão apagados.' : n ? `${T.pl(n, 'inscrição será apagada', 'inscrições serão apagadas')}.` : 'Esta etapa não tem inscrições.';
      perguntar(`Excluir etapa ${e.n}?`, `${oque}${seg ? ' As etapas seguintes mudam de número.' : ''} Não dá para voltar atrás.`, 'Excluir etapa', async () => { try { await DB.excluirEtapa(c, i); } finally { fechar(); } A.esquecer(c); ir(`#/c/${c.id}/etapas`); aviso('Etapa excluída.'); });
    },
    baixar: async d => { await (d.c ? g.Relatorios.baixar(DB.camp(d.c), +d.i, d.r, d.k) : g.Relatorios.baixarAtestados(d.de, d.r)); aviso('Arquivo baixado.'); },
    simular: d => { const { c, i } = alvo(d); abrir(A.pedirSim(c, i)); },
    'sim-sair': () => { const v = g.Simulacao.sair(); ir(v ? `#/c/${v.c}/${v.i}/gerenciar` : '#/campeonatos'); },
    'sim-jogar': d => { const n = g.Simulacao.jogar(!!d.tudo); desenhar(); aviso(n ? 'Resultados inventados para a simulação.' : 'Não há mais jogos.'); },
    'sim-refazer': () => { const c = DB.camp('sim'); DB.desfazerSorteio(c.etapas[0]); A.esquecer(c, 0); ir('#/c/sim/0/gerenciar'); },
    inscricoes: async d => {
      const { c, i, e } = alvo(d), x = { encerrada: DB.situacao(c, i) === 'aberta' };
      if (!x.encerrada && e.inscAte < DB.dia(0)) { if (e.data < DB.dia(0)) throw new DB.Erro('A data do torneio já passou. Mude as datas para reabrir.'); x.inscAte = e.data < DB.dia(7) ? e.data : DB.dia(7); }
      await DB.mudarEtapa(e, x); A.esquecer(c, i); desenhar(); aviso(x.encerrada ? 'Inscrições encerradas. Defina o formato.' : `Inscrições abertas até ${T.fdata(x.inscAte || e.inscAte)}.`);
    },
    grupos: d => { const { c, i } = alvo(d); A.mudarGrupos(c, i, +d.n); desenhar(); const b = $(`[data-ac=grupos][data-n="${d.n}"]`); if (b && !b.disabled) b.focus(); },
    rever: d => { const { c, i } = alvo(d); A.animarSorteio(c, i); },
    'pular-sorteio': () => $('#sorteio').pular(), 'fechar-sorteio': () => $('#sorteio').fechar(),
    desfazer: d => { const { c, i, e } = alvo(d); perguntar('Desfazer sorteio?', DB.temResultado(e) ? 'Todos os resultados já lançados serão apagados. Não dá para voltar atrás.' : 'As equipes voltam para a lista de inscritos.', 'Desfazer sorteio', async () => { try { await DB.desfazerSorteio(e); } finally { fechar(); } A.esquecer(c, i); desenhar(); aviso('Sorteio desfeito.'); }); },
    excluir: d => { const c = DB.camp(d.c); perguntar(`Excluir ${c.nome}?`, 'Inscrições, jogos e resultados serão apagados. Não dá para voltar atrás.', 'Excluir', async () => { try { await DB.excluirCamp(c.id); } finally { fechar(); } ir('#/campeonatos'); aviso('Campeonato excluído.'); }); },
    saiu: async d => { const { c, i, e } = alvo(d); if (e.saidas.includes(d.t)) return; const n = e.cfg.sistema === 'chegada' ? e.saidas.length + 1 : e.sorteio.grupos.flat().length - e.saidas.length; await DB.saiu(e, d.t); desenhar(); aviso(`${T.nEq(c, e, d.t)} ficou em ${n}º lugar.`); },
    voltou: async d => { const { e } = alvo(d); await DB.voltou(e); desenhar(); aviso(e.cfg.sistema === 'chegada' ? 'Última chegada desfeita.' : 'Última saída desfeita.'); },
    encerrar: async d => { const { e } = alvo(d); await DB.encerrar(e, !!d.fim); desenhar(); aviso(d.fim ? 'Prova encerrada.' : 'Prova reaberta.'); },
    jogo: d => { const { c, i } = alvo(d); abrir(A.abrirJogo(c, i, d.k)); },
    'jg-mais': d => A.jg.mais(d.l, +d.n), 'jg-vence': d => A.jg.vence(d.l), 'jg-lado': d => A.jg.lado(d.l), 'jg-ev': d => A.jg.evento(d.m, d.tipo, +d.q), 'jg-tira': d => A.jg.tira(+d.ix),
    'jg-salvar': () => gravar('salvar', 'Resultado salvo.'), 'jg-limpar': () => gravar('limpar', 'Resultado apagado.'), 'jg-agenda': () => gravar('agenda', 'Agenda salva.')
  };
  function gravar(modo, msg) {
    const x = A.jg.preparar(modo); if (x.erro) { $('#jg-erro').textContent = x.erro; return; }
    const fim = async () => { await x.gravar(); fechar(); desenhar(); aviso(msg); };
    if (x.perde > 0) perguntar('Isso muda os jogos seguintes', `${T.pl(x.perde, 'resultado já lançado deixa', 'resultados já lançados deixam')} de valer, porque os participantes mudam.`, 'Salvar mesmo assim', fim, () => { A.jg.redesenhar(); }); else return fim();
  }
  /* enquanto uma ação espera o banco, os outros toques são ignorados */
  let ocupado = false;
  async function ocupar(f) {
    if (ocupado) return; ocupado = true; const t = setTimeout(() => document.body.classList.add('espera-banco'), 250);
    try { return await f(); } finally { ocupado = false; clearTimeout(t); document.body.classList.remove('espera-banco'); }
  }
  document.addEventListener('click', ev => {
    const b = ev.target.closest('[data-ac]'); if (!b) return;
    const k = b.dataset.ac, u = DB.eu();
    if ((soAdmin.has(k) || k.startsWith('jg-')) && !(u && u.admin)) return;
    if (k === 'voltar') { if (ev.ctrlKey || ev.metaKey || ev.shiftKey) return; ev.preventDefault(); }
    ocupar(() => AC[k](b.dataset, b)).catch(e => { if (!(e instanceof DB.Erro)) console.error(e); aviso(e instanceof DB.Erro ? e.message : 'Algo deu errado. Recarregue a página e tente de novo.'); });
  });

  /* ---------- formulários ---------- */
  /* depois do login a pessoa escolhe a área; quem veio por um convite vai direto para ele */
  function depoisDeEntrar() { if (!localStorage.getItem('ct-convite')) localStorage.removeItem('ct-area'); novaTrilha(); ir('#/'); }
  const nomeOk = n => { if (n.trim().split(/\s+/).length < 2) throw new DB.Erro('Escreva o nome completo, com sobrenome.'); };
  const senhaOk = d => {
    const s = d.senha;
    if (s.length < 8 || !/[A-Z]/.test(s) || !/[a-z]/.test(s) || !/\d/.test(s) || !/[^A-Za-z0-9]/.test(s)) throw new DB.Erro('A senha precisa de 8 caracteres, com maiúscula, minúscula, número e símbolo.');
    if (s !== d.senha2) throw new DB.Erro('As senhas não são iguais.');
  };
  const inteiro = (v, min, max, n) => { const x = parseInt(v, 10); if (!(x >= min && x <= max)) throw new DB.Erro(`${n}: use um número de ${min} a ${max}.`); return x; };
  const FM = {
    'conferir-doc': async (d, f) => {
      await DB.avaliarDoc(f.dataset.p, f.dataset.d, d.aptidao === 'inapto' ? 'nao' : 'ok', d.emissao, d.aptidao);
      fechar(); desenhar(); aviso(`${DB.curto(DB.pessoa(f.dataset.p).nome)}: ${g.Atestado.situacao(DB.pessoa(f.dataset.p)).nome.toLowerCase()}.`);
    },
    entrar: async d => { await DB.entrar(d.email, d.senha); depoisDeEntrar(); },
    cadastro: async d => {
      nomeOk(d.nome); senhaOk(d);
      if (!/^[A-Z0-9./-]{1,20}$/i.test(d.matricula.trim())) throw new DB.Erro('Confira a matrícula: use só letras e números.');
      if (await DB.cadastrar(d) === 'confirmar') return ir('#/confirme');
      depoisDeEntrar(); aviso('Cadastro criado.');
    },
    esqueci: async d => { await DB.esqueci(d.email); ir('#/link-enviado'); },
    'nova-senha': async d => { senhaOk(d); await DB.trocarSenha(d.senha); ir('#/'); aviso('Senha nova salva.'); },
    codigo: async d => { const c = d.codigo.replace(/\D/g, ''); if (c.length !== 6) throw new DB.Erro('O código tem 6 números.'); await DB.confirmarCodigo(c); desenhar(true); aviso('Código confirmado.'); },
    'excluir-conta': async d => { g.Simulacao.sair(); await DB.excluirConta(d.senha); localStorage.removeItem('ct-area'); fechar(); ir('#/'); aviso('Sua conta foi excluída.'); },
    perfil: async (d, f) => {
      const id = f.dataset.id, u = DB.s.usuarios.find(x => x.id === id); if (!d.tipo || d.tipo === DB.tipoPerfil(u)) return fechar();
      const fim = async () => { try { await DB.mudarPerfil(id, d.tipo); } finally { fechar(); } desenhar(); aviso('Perfil salvo.'); };
      if (u.admin || d.tipo === 'associado') return fim();
      perguntar(`Tornar ${DB.curto(u.nome)} administrador?`, 'A pessoa passa a ver os dados e os atestados de todos, e pode criar, mudar e excluir torneios e pessoas.' + (DB.usaCodigo ? ' No próximo acesso, ela configura o código no celular.' : ''), 'Tornar administrador', fim, () => abrir(A.pessoa(id)));
    },
    dependente: async d => { nomeOk(d.nome); await DB.novoDependente(d); fechar(); desenhar(); aviso('Dependente adicionado.'); },
    inscrever: async (d, f, fd) => {
      const { c, i } = alvo(f.dataset), u = DB.eu(); let ps = fd.getAll('pid');
      if (d.busca !== undefined) { const x = DB.s.usuarios.find(y => !y.admin && DB.norm(y.nome) === DB.norm(d.busca)); if (!x) throw new DB.Erro('Escolha um nome da lista.'); ps = [x.id]; }
      const t = await DB.inscrever(c, i, u, d.nome || '', ps), ind = T.mod(c).tipo === 'individual';
      ir(ind ? `#/c/${c.id}/${i}/inscritos` : `#/equipe/${c.id}/${i}/${t.id}`); aviso(ind ? 'Inscrição confirmada.' : T.mod(c).tipo === 'equipe' ? 'Equipe inscrita. Agora convide os atletas.' : 'Inscrição feita.');
    },
    convidar: async (d, f) => { const x = alvo(f.dataset); await DB.adicionar(x.c, x.i, x.t, d, DB.eu()); desenhar(); aviso('Vaga reservada. Agora envie o link.'); },
    aceitar: async (d, f, fd) => { const x = DB.porToken(f.dataset.k); await DB.aceitar(x.c, x.i, x.t, DB.eu(), fd.getAll('pid')); ir(`#/equipe/${x.c.id}/${x.i}/${x.t.id}`); aviso('Convite aceito.'); },
    novo: async d => {
      const et = d.porEtapas === 'on', m = R.MODALIDADES[d.modalidade];
      if (!et && d.inscAte > d.data) throw new DB.Erro('As inscrições precisam terminar antes do início.');
      if (!et && !d.inscAte) throw new DB.Erro('Informe até quando vão as inscrições.');
      const c = await DB.criarCamp({ ...d, porEtapas: et, max: m.tipo === 'equipe' ? inteiro(d.max, 1, 40, 'Máximo de atletas') : m.max, nEtapas: et ? inteiro(d.nEtapas, 2, 24, 'Número de etapas') : 1, antecedencia: et ? inteiro(d.antecedencia, 0, 28, 'Dias antes') : 0 });
      ir(`#/c/${c.id}/${et ? 'etapas' : '0/gerenciar'}`); aviso('Campeonato publicado. As inscrições estão abertas.');
    },
    iniciar: async d => {
      const m = R.MODALIDADES[d.modalidade]; if (d.inscAte > d.data) throw new DB.Erro('As inscrições precisam terminar antes do início.');
      const c = await DB.criarCamp({ ...d, evento: 'olimpiadas', porPais: d.porPais ? inteiro(d.porPais, 1, 40, 'Máximo por país') : null, porEtapas: false, nEtapas: 1, antecedencia: 0, max: m.tipo === 'equipe' ? inteiro(d.max, 1, 40, 'Máximo de atletas') : m.max });
      ir(`#/c/${c.id}/0/gerenciar`); aviso('Torneio iniciado. As inscrições estão abertas.');
    },
    simular: (d, f) => { const { c, i } = alvo(f.dataset), s = g.Simulacao.criar(c, i, inteiro(d.n, 2, 64, 'Quantidade')); A.esquecer(s, 0); fechar(); ir('#/c/sim/0/gerenciar'); },
    datas: async (d, f) => { const { e } = alvo(f.dataset); if (d.inscAte > d.data) throw new DB.Erro('As inscrições precisam terminar antes da data do torneio.'); await DB.mudarEtapa(e, { data: d.data, inscAte: d.inscAte }); desenhar(); aviso('Datas salvas.'); },
    pontos: async (d, f, fd) => { const c = DB.camp(f.dataset.c), l = fd.getAll('p').map(x => inteiro(x, 0, 999, 'Pontos')), resto = inteiro(d.resto, 0, 999, 'Pontos'); for (const id of d.todos ? DB.doEvento('olimpiadas').map(x => x.id) : [c.id]) await DB.mudarPontos(DB.camp(id), l, resto); desenhar(); aviso('Pontuação salva.'); },
    formato: async (d, f) => { const { c, i } = alvo(f.dataset), r = A.rascunho(c, i); await DB.sortear(c, i, { sistema: r.sistema, grupos: r.grupos, final: r.final, terceiro: r.terceiro, pts: r.pts.slice() }, r.so); A.esquecer(c, i); desenhar(); A.animarSorteio(DB.camp(c.id), i); }
  };
  const fmAdmin = new Set(['conferir-doc', 'iniciar', 'perfil', 'simular', 'novo', 'datas', 'pontos', 'formato']);
  document.addEventListener('submit', async ev => {
    const f = ev.target.closest('[data-form]'); if (!f) return; ev.preventDefault();
    const u = DB.eu(); if (fmAdmin.has(f.dataset.form) && !(u && u.admin)) return;
    const er = $('.erro', f), fd = new FormData(f); if (er) er.textContent = '';
    try { await ocupar(() => FM[f.dataset.form](Object.fromEntries(fd), f, fd)); }
    catch (e) { if (!(e instanceof DB.Erro)) console.error(e); if (er) er.textContent = e instanceof DB.Erro ? e.message : 'Algo deu errado. Recarregue a página e tente de novo.'; }
  });
  let vezBusca = 0;
  document.addEventListener('input', async ev => {
    const x = ev.target;
    if (x.id === 'busca') {
      const q = x.value.trim(), vez = ++vezBusca; let l = [];
      if (q.length > 2) { if (DB.real) await new Promise(r => setTimeout(r, 300)); if (vez !== vezBusca) return; try { l = await DB.buscar(q); } catch (e) { return aviso(e.message); } }
      if (vez !== vezBusca || !$('#achados')) return; const a = alvo(x.dataset);
      $('#achados').innerHTML = l.length ? h`<ul class="lista">${l.map(p => { const o = DB.ondeJoga(a.e, p.id, a.t.id), ja = a.t.membros.some(m => m.pid === p.id && m.st !== 'nao'); return h`<li><div><span><b>${p.nome}</b>${p.de ? h`<small>Dependente de ${DB.curto(p.de)}</small>` : p.dep ? h`<small>Dependente</small>` : ''}</span>${ja ? h`<span class="leve">Já está na lista</span>` : o ? h`<span class="leve">Em outra inscrição</span>` : h`<button class="b claro mini" data-ac="add" data-c="${x.dataset.c}" data-i="${x.dataset.i}" data-t="${x.dataset.t}" data-p="${p.id}">Convidar</button>`}</div></li>`; })}</ul>` : q.length < 3 ? '' : h`<p class="nota">Ninguém cadastrado com esse nome. Convide pela opção abaixo.</p>`;
    } else if (x.id === 'pais') { const a = alvo(x.dataset); $('#dica-pais').textContent = T.dicaPais(a.c, a.e, x.value);
    } else if (x.id === 'at-data') { $('#at-prazo').textContent = g.Atestado.prazo(x.value);
    } else if (x.id === 'filtro') { const q = DB.norm(x.value); document.querySelectorAll('[data-busca]').forEach(l => l.hidden = !l.dataset.busca.includes(q)); }
    else if (x.dataset.jg) A.jg.campo(x);
  });
  document.addEventListener('change', ev => {
    const x = ev.target, f = x.closest('form');
    if (x.dataset.quadro !== undefined) { const m = $('#q-mod'), a = $('#q-ano'); ir(`#/quadro/${m.value}${a ? '/' + a.value : ''}`); return; }
    if (x.dataset.jg) { if (A.jg.campo(x)) A.jg.redesenhar(); return; }
    if (x.dataset.doc && x.files[0]) {
      const a = x.files[0], p = DB.pessoa(x.dataset.doc);
      if (!/\.pdf$/i.test(a.name) && !/^image\//.test(a.type)) return aviso('Envie um PDF ou uma foto.');
      if (a.size > 10485760) return aviso('O arquivo passa de 10 MB. Envie um menor.');
      if (ocupado) return;
      abrir(g.Atestado.lendo);
      return ocupar(async () => { const l = await g.Atestado.ler(a, p); await DB.enviarDoc(p.id, a, l); return l; }).then(l => { desenhar(); abrir(g.Atestado.resposta(p, l)); }, e => { if (jan.open) fechar(); if (!(e instanceof DB.Erro)) console.error(e); desenhar(); aviso(e instanceof DB.Erro ? e.message : 'O arquivo não foi enviado. Tente de novo.'); });
    }
    if (f && f.dataset.form === 'iniciar' && x.name === 'modalidade') { const q = $('[data-se=max]', f); if (q) q.hidden = R.MODALIDADES[x.value].tipo !== 'equipe'; }
    if (f && f.dataset.form === 'novo' && (x.id === 'n-mod' || x.id === 'n-et')) A.ajustarNovo(f, x.id === 'n-mod');
    if (f && f.dataset.form === 'formato' && A.mudouFormato(f, x)) { const n = x.name, v = x.value; desenhar(); const y = document.querySelector(`[data-form=formato] [name="${n}"]${x.type === 'radio' ? `[value="${v}"]` : ''}`); if (y) y.focus({ preventScroll: true }); }
  });
  document.addEventListener('keydown', e => { const s = $('#sorteio'); if (e.key === 'Escape' && !s.hidden) s.fechar(); });
  /* outra aba do mesmo navegador mudou os dados */
  addEventListener('storage', e => { if (!DB.real && e.key === 'ct-app-v1' && e.newValue) { DB.recarregar(); if (!jan.open && $('#sorteio').hidden) desenhar(); } });

  /* chegaram novidades do banco: redesenha só se ninguém estiver preenchendo algo */
  const atualizou = () => { const a = document.activeElement; if (ocupado || jan.open || !$('#sorteio').hidden || $('main form') && !/^#\/c\//.test(location.hash) || $('[data-form=formato]') || a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) return; const y = scrollY; desenhar(); scrollTo(0, y); };
  g.App = { desenhar, atualizou };

  /* ---------- abertura ---------- */
  const cortina = $('#abertura'), calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  $('.ab-arte', cortina).innerHTML = ['volei', 'basquete', 'cartas', 'campo'].map(k => `<svg class="ab-${k}" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid ${k === 'cartas' ? 'meet' : 'slice'}">${T.ARTE[k]}</svg>`).join('');
  cortina.querySelectorAll('svg *').forEach(x => x.setAttribute('pathLength', 1));
  /* mostra a vinheta; termina sozinha, com um toque ou com uma tecla */
  function subir() {
    return new Promise(r => {
      cortina.getAnimations().forEach(x => x.cancel()); cortina.classList.remove('vai', 'sai'); cortina.hidden = false; void cortina.offsetWidth;
      document.body.classList.add('travado'); cortina.classList.add('vai');
      const fim = () => { clearTimeout(t); cortina.removeEventListener('click', fim); removeEventListener('keydown', fim); r(); }, t = setTimeout(fim, calmo ? 1200 : 3300);
      cortina.addEventListener('click', fim); addEventListener('keydown', fim);
    });
  }
  /* a cortina se recolhe até virar o topo da tela que está por baixo */
  function recolher() {
    if (cortina.hidden) return; document.body.classList.remove('travado');
    const x = $('.porta') || $('.entrada-arte') || $('.topo'), q = x && x.getBoundingClientRect(), fim = () => { cortina.hidden = true; };
    if (calmo || !q || !cortina.animate) return fim();
    cortina.classList.add('sai'); setTimeout(() => { if (cortina.classList.contains('sai')) fim(); }, 1500); // se a animação não rodar, some do mesmo jeito
    cortina.animate([{ clipPath: 'inset(0 0 0 0)' }, { clipPath: `inset(${q.top}px ${innerWidth - q.right}px ${Math.max(0, innerHeight - q.bottom)}px ${q.left}px)` }], { duration: 600, easing: 'cubic-bezier(.7,0,.2,1)', fill: 'forwards' }).finished.then(() => cortina.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'forwards' }).finished).then(fim, () => {});
  }
  const doEmail = /(access_token|error)=/.test(location.hash), cena = cortina.hidden ? Promise.resolve() : subir();
  const carregou = DB.iniciar().then(m => { anterior = location.hash; const st = history.state; if (st && typeof st.onde === 'number' && trilha[st.onde]) onde = st.onde; else trilha = []; desenhar(true); anotar(T.area()); if (m) aviso(m); if (!DB.conta() && cortina.hidden && !doEmail) subir().then(recolher); /* a sessão guardada tinha vencido */ })
    .catch(e => { console.error(e); $('#app').innerHTML = h`<main class="parado"><p>${e instanceof DB.Erro ? e.message : 'Não deu para abrir o aplicativo.'}</p><button class="b" onclick="location.reload()">Tentar de novo</button></main>`; });
  Promise.all([cena, Promise.race([carregou, new Promise(r => setTimeout(r, 8000))])]).then(recolher);
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})(window);
