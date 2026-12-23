/* Versão real: troca os dados de demonstração pelo banco (Supabase).
   Só entra em ação quando js/config.js tem o endereço do projeto. Com ?demo no endereço, continua a demonstração.
   O banco confere todas as regras de novo; aqui só se pede e se mostra a resposta. */
(function (g) {
  'use strict';
  const C = g.CT_CONFIG || {}, DB = g.DB;
  if (!C.url || /[?&]demo\b/.test(location.search)) return;
  const Erro = DB.Erro;
  let sb = null, S = null, previa = {}, ultima = 0, nivel = null, fator = null;
  const base = () => location.origin + location.pathname;

  async function ok(p) {
    let r; try { r = await p; } catch (e) { throw new Erro('Sem conexão. Confira a internet e tente de novo.'); }
    if (!r.error) return r.data;
    const e = r.error, m = e.message || '', cod = e.code || '';
    if (cod === 'P0001') throw new Erro(m);
    if (cod === 'PGRST202') throw Object.assign(new Erro('O banco ainda não recebeu esta atualização. Tente mais tarde.'), { antigo: true });
    if (cod === '23505') throw new Erro('Isso já foi registrado. Atualize a página.');
    if (/fetch|network/i.test(m) || e.status === 0) throw new Erro('Sem conexão. Confira a internet e tente de novo.');
    if (cod === 'invalid_credentials') throw new Erro('E-mail ou senha não conferem. Confira e tente de novo.');
    if (cod === 'email_not_confirmed') throw new Erro('Confirme seu e-mail primeiro. Procure a mensagem na caixa de entrada e no spam.');
    if (cod === 'user_already_exists' || cod === 'email_exists') throw new Erro('Já existe cadastro com este e-mail. Use "Entrar".');
    if (/rate_limit/.test(cod) || e.status === 429) throw new Erro('Muitas tentativas seguidas. Espere alguns minutos.');
    if (cod === 'weak_password') throw new Erro('Escolha uma senha mais forte.');
    if (/^mfa_(verification_failed|challenge_expired)/.test(cod)) throw new Erro('Código errado ou vencido. Espere aparecer o próximo e tente de novo.');
    if (cod === 'insufficient_aal') throw new Erro('Digite antes o código do celular.');
    if (cod === 'same_password') throw new Erro('A senha nova precisa ser diferente da atual.');
    if (/Database error saving new user/i.test(m)) throw new Erro('Confira os dados. Esta matrícula pode já estar cadastrada.');
    console.error(e); throw new Erro('Não deu para concluir agora. Tente de novo em instantes.');
  }
  const rpc = (f, a) => ok(sb.rpc(f, a));
  async function carregar() {
    const s = await rpc('carregar');
    s.camps.forEach(c => c.etapas.forEach(e => { e.seq = Math.max(0, ...Object.values(e.res).map(r => r.seq || 0)); e.equipes.forEach(t => t.membros.forEach(m => { if (m.pid && s.pessoas[m.pid]) m.nome = s.pessoas[m.pid]; })); }));
    const eu = s.usuarios.find(u => u.id === s.eu); nivel = null;
    if (C.codigoAdmin && eu && eu.admin) { const a = await sb.auth.mfa.getAuthenticatorAssuranceLevel(); nivel = a.data || { currentLevel: 'aal1', nextLevel: 'aal1' }; }
    S = s; ultima = Date.now(); Object.entries(previa).forEach(([k, v]) => ligarConvite(k, v));
  }
  async function apagarArquivos(l) {
    if (!l.length) return; const r = await sb.storage.from('atestados').remove(l);
    if (r.error || r.data.length !== l.length) { console.error(r.error); throw new Erro('Não deu para apagar os arquivos. Tente de novo.'); }
  }
  /* pede e em seguida recarrega, para a tela mostrar o que ficou gravado */
  async function pedir(f, a) { let r; try { r = await rpc(f, a); } catch (e) { carregar().catch(() => {}); throw e; } await carregar(); return r; }
  function ligarConvite(k, v) { const c = v && S && S.camps.find(x => x.id === v.camp), e = c && c.etapas.find(x => x.id === v.etapa), t = e && e.equipes.find(x => x.id === v.equipe); if (t) t.token = k; }

  const pessoaDemo = DB.pessoa, tokenDemo = DB.porToken;
  Object.defineProperty(DB, 's', { get: () => S });
  Object.assign(DB, {
    real: true,
    async iniciar() {
      await new Promise((r, x) => { const s = document.createElement('script'); s.src = 'js/vendor/supabase-js-2.120.1.js'; s.onload = r; s.onerror = () => x(new Erro('Não deu para carregar o aplicativo. Confira a internet.')); document.head.append(s); });
      const h = location.hash, volta = /(^#|&)(access_token|error)=/.test(h), nova = /type=recovery/.test(h), falhou = /(^#|&)error=/.test(h);
      sb = g.supabase.createClient(C.url, C.chavePublica, { auth: { flowType: 'implicit', detectSessionInUrl: true, storageKey: 'ct-app-conta' } });
      const ses = (await sb.auth.getSession()).data.session;
      if (volta) history.replaceState(null, '', location.pathname + (ses && nova ? '#/nova-senha' : '#/'));
      /* conta apagada pela organização: esquece a sessão e volta para a entrada */
      if (ses) try { await carregar(); } catch (e) { if (!/Entre na sua conta/.test(e.message)) throw e; await sb.auth.signOut({ scope: 'local' }); }
      sb.auth.onAuthStateChange(ev => { if (ev === 'SIGNED_OUT' && S) { S = null; nivel = null; fator = null; g.App.desenhar(true); } });
      const at = async () => { if (!S || document.hidden || Date.now() - ultima < 20000) return; ultima = Date.now(); try { await carregar(); g.App.atualizou(); } catch (e) { /* tenta na próxima volta */ } };
      document.addEventListener('visibilitychange', at); addEventListener('hashchange', at); setInterval(at, 45000);
      return falhou ? 'Este link venceu ou já foi usado. Peça outro.' : volta && ses && !nova ? 'E-mail confirmado.' : '';
    },
    recarregarAgora: carregar,
    salvar() { throw new Error('a versão real não grava no navegador'); },

    /* conta */
    conta: () => S ? S.usuarios.find(u => u.id === S.eu) || null : null,
    async entrar(email, senha) { await ok(sb.auth.signInWithPassword({ email: email.trim(), password: senha })); await carregar(); },
    /* código no celular: só para administradores, e quem exige é o banco */
    usaCodigo: !!C.codigoAdmin,
    faltaCodigo: () => !!nivel && nivel.currentLevel !== 'aal2',
    temCodigo: () => !!nivel && nivel.nextLevel === 'aal2',
    codigoNovo: () => fator,
    async prepararCodigo() {
      const l = await ok(sb.auth.mfa.listFactors());
      for (const f of l.all) if (f.status !== 'verified') await ok(sb.auth.mfa.unenroll({ factorId: f.id }));
      const f = await ok(sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Celular ' + Date.now(), issuer: 'Campeonatos e Torneios' }));
      const q = f.totp.qr_code, svg = q.startsWith('data:') ? q.slice(q.indexOf(',') + 1) : q;
      fator = { id: f.id, qr: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(/^%3C/i.test(svg) ? decodeURIComponent(svg) : svg), segredo: f.totp.secret, uri: f.totp.uri };
    },
    async confirmarCodigo(c) {
      let id = fator && fator.id;
      if (!id) { const l = await ok(sb.auth.mfa.listFactors()); id = l.totp.length && l.totp[0].id; }
      if (!id) throw new Erro('Configure o código antes.');
      await ok(sb.auth.mfa.challengeAndVerify({ factorId: id, code: c })); fator = null; await carregar();
    },
    async trocarCelular() {
      const l = await ok(sb.auth.mfa.listFactors());
      for (const f of l.all) await ok(sb.auth.mfa.unenroll({ factorId: f.id }));
      await ok(sb.auth.refreshSession()); fator = null; await carregar();
    },
    async sair() { localStorage.removeItem('ct-modo'); S = null; nivel = null; fator = null; await sb.auth.signOut({ scope: 'local' }); },
    async cadastrar(d) {
      const r = await ok(sb.auth.signUp({ email: d.email.trim(), password: d.senha, options: { emailRedirectTo: base(), data: { nome: d.nome.trim(), nasc: d.nasc, matricula: d.matricula.trim().toUpperCase() } } }));
      if (r.user && r.user.identities && !r.user.identities.length) throw new Erro('Já existe cadastro com este e-mail. Use "Entrar" ou "Esqueci minha senha".');
      if (!r.session) return 'confirmar';
      await carregar();
    },
    esqueci: email => ok(sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: base() })),
    trocarSenha: s => ok(sb.auth.updateUser({ password: s })),

    /* pessoas */
    pessoa(id) { return pessoaDemo(id) || (S.pessoas[id] ? { id, nome: S.pessoas[id], resp: { id: null, nome: '' }, docs: [] } : null); },
    buscar: async q => (await rpc('buscar_pessoas', { p_busca: q })),
    novoDependente: d => pedir('novo_dependente', { p_nome: d.nome, p_nasc: d.nasc, p_parentesco: d.parentesco }),
    removerDependente: id => pedir('remover_dependente', { p_pessoa: id }),
    async enviarDoc(p, a, leitura) {
      const ext = (a.name.match(/\.([a-z0-9]{2,5})$/i) || ['', 'pdf'])[1].toLowerCase(), caminho = `${S.eu}/${crypto.randomUUID()}.${ext}`;
      const r = await sb.storage.from('atestados').upload(caminho, a, { contentType: a.type || (ext === 'pdf' ? 'application/pdf' : 'image/jpeg') });
      if (r.error) { console.error(r.error); throw new Erro('O arquivo não foi enviado. Use PDF ou foto de até 10 MB.'); }
      const d = { p_pessoa: p, p_nome: a.name, p_caminho: caminho };
      /* banco sem a atualização 0007: envia sem a leitura, e o administrador lê depois */
      try { await pedir('registrar_documento', { ...d, p_leitura: leitura || null }).catch(e => { if (!e.antigo) throw e; return pedir('registrar_documento', d); }); } catch (e) { await sb.storage.from('atestados').remove([caminho]); throw e; }
    },
    async removerDoc(p, id) { const d = DB.pessoa(p).docs.find(x => x.id === id); const r = await sb.storage.from('atestados').remove([d.caminho]); if (r.error) throw new Erro('Não deu para apagar o arquivo. Tente de novo.'); await pedir('remover_documento', { p_documento: id }); },
    avaliarCadastro: (id, st) => pedir('avaliar_cadastro', { p_perfil: id, p_situacao: st }),
    mudarPerfil: (id, tipo) => pedir('mudar_perfil', { p_perfil: id, p_tipo: tipo }),
    async excluirPessoa(id) {
      await apagarArquivos(await rpc('preparar_exclusao', { p_perfil: id }));
      await pedir('excluir_pessoa', { p_perfil: id });
    },
    async excluirConta(senha) {
      await ok(sb.auth.signInWithPassword({ email: DB.conta().email, password: senha || '' }));
      for (;;) { const l = await ok(sb.storage.from('atestados').list(S.eu, { limit: 100 })); if (!l.length) break; await apagarArquivos(l.map(x => `${S.eu}/${x.name}`)); }
      await rpc('excluir_minha_conta'); await DB.sair();
    },
    aberturas: () => rpc('ver_aberturas'),
    avaliarDoc: (p, id, st, emissao, aptidao) => pedir('avaliar_documento', { p_documento: id, p_situacao: st, p_emissao: emissao || null, p_aptidao: aptidao || null }),
    /* o banco registra quem abriu antes de liberar o arquivo */
    async linkDoc(p, id) { const r = await sb.storage.from('atestados').createSignedUrl(await rpc('abrir_documento', { p_documento: id }), 60); if (r.error) throw new Erro('Não deu para abrir o arquivo.'); return r.data.signedUrl; },
    async baixarDoc(p, id) { const d = DB.pessoa(p).docs.find(x => x.id === id), r = await fetch(await DB.linkDoc(p, id)); if (!r.ok) throw new Erro('Não deu para abrir o arquivo.'); const b = await r.blob(); return new File([b], d.caminho, { type: b.type }); },

    /* campeonatos */
    async criarCamp(d) { const c = DB.montarCamp(d), id = await pedir('criar_campeonato', { p: { ...c, etapas: c.etapas.map(e => ({ data: e.data, inscAte: e.inscAte, cfg: e.cfg })) } }); return DB.camp(id); },
    novaEtapa(c) { const e = DB.proximaEtapa(c); return pedir('nova_etapa', { p_camp: c.id, p_data: e.data, p_insc_ate: e.inscAte, p_cfg: e.cfg }); },
    excluirEtapa: (c, i) => pedir('excluir_etapa', { p_etapa: c.etapas[i].id }),
    excluirCamp: id => pedir('excluir_campeonato', { p_camp: id }),
    mudarEtapa: (e, d) => pedir('mudar_etapa', { p_etapa: e.id, p_data: d.data || e.data, p_insc_ate: d.inscAte || e.inscAte, p_encerrada: d.encerrada === undefined ? e.encerrada : d.encerrada }),
    mudarPontos: (c, l, resto) => pedir('mudar_pontos', { p_camp: c.id, p_ranking: l, p_resto: resto }),

    /* inscrições */
    inscrever: async (c, i, u, nome, pids) => ({ id: await pedir('inscrever', { p_etapa: c.etapas[i].id, p_nome: nome, p_pessoas: pids }) }),
    adicionar: (c, i, t, d) => pedir('adicionar_membro', { p_equipe: t.id, p_pessoa: d.pid || null, p_nome: d.nome || null, p_email: d.email || null }),
    remover: (t, ix) => pedir('remover_membro', { p_membro: t.membros[ix].id }),
    cancelar: (e, tid) => pedir('cancelar_inscricao', { p_equipe: tid }),
    aceitar: (c, i, t, u, pids) => pedir('aceitar_convite', { p_token: t.token, p_pessoas: pids }),
    recusar: t => pedir('recusar_convite', { p_token: t.token }),
    porToken(k) { if (S) return tokenDemo(k); const v = previa[k]; return v ? { c: { nome: v.camp_nome, modalidade: v.modalidade, evento: v.evento }, t: { nome: v.equipe_nome } } : null; },
    /* devolve true quando descobriu algo novo sobre o link */
    async verConvite(k) { if (k in previa) return false; previa[k] = null; try { previa[k] = await rpc('ver_convite', { p_token: k }); } catch (e) { delete previa[k]; throw e; } if (S) ligarConvite(k, previa[k]); return !!previa[k]; },

    /* disputa */
    sortear(c, i, cfg, so) { const x = DB.montarSorteio(c, i, cfg, so); return pedir('gravar_sorteio', { p_etapa: c.etapas[i].id, p_cfg: x.cfg, p_grupos: x.grupos }); },
    desfazerSorteio: e => pedir('desfazer_sorteio', { p_etapa: e.id }),
    saiu: (e, t) => pedir('marcar_saida', { p_etapa: e.id, p_equipe: t }),
    voltou: e => pedir('desfazer_saida', { p_etapa: e.id }),
    encerrar: (e, acabou) => pedir('encerrar_prova', { p_etapa: e.id, p_fim: !!acabou }),
    lancar(e, j, r) { const { ok: foi, ta, tb, seq, ...dados } = r; return pedir('lancar_resultado', { p_etapa: e.id, p_chave: j.k, p_ta: j.a, p_tb: j.b, p_ok: !!foi, p_dados: dados }); }
  });
})(window);
