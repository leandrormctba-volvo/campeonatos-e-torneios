-- Testa as regras no Supabase de verdade, com pessoas inventadas. Nada fica gravado:
-- o teste termina sempre com um "erro" de propósito, que desfaz tudo. Procure RESULTADO na mensagem.
do $$
declare
  ana uuid := gen_random_uuid(); bia uuid := gen_random_uuid(); adm uuid := gen_random_uuid();
  camp uuid; et uuid; t1 uuid; t2 uuid; dep uuid; tk text; j jsonb; certos int := 0; falhas text := ''; v text;
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, email_confirmed_at, created_at, updated_at)
  select '00000000-0000-0000-0000-000000000000', x.id, 'authenticated', 'authenticated', x.e, jsonb_build_object('nome', x.n, 'nasc', '1990-01-01', 'matricula', x.m), now(), now(), now()
  from (values (ana, 'teste-ana@exemplo.invalid', 'Ana Teste', 'TESTE1'), (bia, 'teste-bia@exemplo.invalid', 'Bia Teste', 'TESTE2'), (adm, 'teste-adm@exemplo.invalid', 'Adm Teste', 'TESTE3')) x(id, e, n, m);
  update public.perfis set admin = true, situacao = 'ok' where id = adm;
  update public.perfis set situacao = 'ok' where id = ana;
  set local role authenticated;

  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  camp := public.criar_campeonato('{"nome":"Teste","modalidade":"truco","categoria":"Misto / livre","local":"x","max":2,"porEtapas":true,"ranking":[22,20],"resto":4,"regras":"","etapas":[{"data":"2099-02-01","inscAte":"2099-01-01","cfg":{}}]}');
  et := (public.carregar() -> 'camps' -> 0 -> 'etapas' -> 0 ->> 'id')::uuid;

  perform set_config('request.jwt.claims', json_build_object('sub', ana, 'role', 'authenticated')::text, true);
  begin perform public.criar_campeonato('{}'); falhas := falhas || ' associado-criou-campeonato'; exception when raise_exception then certos := certos + 1; end;
  begin perform count(*) from public.perfis; falhas := falhas || ' leu-tabela'; exception when insufficient_privilege then certos := certos + 1; end;
  dep := public.novo_dependente('Léo Teste', '2012-01-01', 'Filho(a)');
  t1 := public.inscrever(et, '', array[ana]);
  perform public.adicionar_membro(t1, null, 'Bia', 'teste-bia@exemplo.invalid');
  insert into storage.objects (bucket_id, name) values ('atestados', ana || '/a.pdf');
  perform public.registrar_documento(ana, 'a.pdf', ana || '/a.pdf');
  begin insert into storage.objects (bucket_id, name) values ('atestados', bia || '/a.pdf'); falhas := falhas || ' enviou-na-pasta-de-outro'; exception when insufficient_privilege then certos := certos + 1; end;

  perform set_config('request.jwt.claims', json_build_object('sub', bia, 'role', 'authenticated')::text, true);
  if jsonb_array_length(public.carregar() -> 'camps') = 0 then certos := certos + 1; else falhas := falhas || ' pendente-viu-campeonato'; end if;
  begin perform public.buscar_pessoas('leo tes'); falhas := falhas || ' pendente-buscou'; exception when raise_exception then certos := certos + 1; end;
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  perform public.avaliar_cadastro(bia, 'ok');
  perform set_config('request.jwt.claims', json_build_object('sub', bia, 'role', 'authenticated')::text, true);
  j := public.carregar();
  tk := j -> 'camps' -> 0 -> 'etapas' -> 0 -> 'equipes' -> 0 ->> 'token';
  if tk is not null then certos := certos + 1; else falhas := falhas || ' convite-nao-chegou'; end if;
  if j::text not like '%TESTE1%' and j::text not like '%teste-ana@%' and j::text not like '%a.pdf%' then certos := certos + 1; else falhas := falhas || ' vazou-dado'; end if;
  if (select count(*) from storage.objects where bucket_id = 'atestados') = 0 then certos := certos + 1; else falhas := falhas || ' viu-atestado'; end if;
  begin perform public.aceitar_convite(tk, array[ana]); falhas := falhas || ' aceitou-por-outro'; exception when raise_exception then certos := certos + 1; end;
  perform public.aceitar_convite(tk, array[bia]);
  if jsonb_array_length(public.buscar_pessoas('leo tes')) = 1 then certos := certos + 1; else falhas := falhas || ' busca'; end if;

  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  if (select count(*) from storage.objects where bucket_id = 'atestados' and name = ana || '/a.pdf') = 0 then certos := certos + 1; else falhas := falhas || ' atestado-sem-registro'; end if;
  perform public.abrir_documento((select (x ->> 'id')::uuid from jsonb_path_query(public.carregar(), '$.usuarios[*].docs[*]') x where x ->> 'caminho' = ana || '/a.pdf'));
  if (select count(*) from storage.objects where bucket_id = 'atestados' and name = ana || '/a.pdf') = 1 then certos := certos + 1; else falhas := falhas || ' adm-sem-atestado'; end if;
  begin perform public.avaliar_documento((select id from public.documentos where caminho = ana || '/a.pdf'), 'ok'); falhas := falhas || ' tabela-aberta'; exception when insufficient_privilege then certos := certos + 1; end;
  v := (select x ->> 'id' from jsonb_path_query(public.carregar(), '$.usuarios[*].docs[*]') x where x ->> 'caminho' = ana || '/a.pdf');
  begin perform public.avaliar_documento(v::uuid, 'ok'); falhas := falhas || ' aprovou-sem-data'; exception when raise_exception then certos := certos + 1; end;
  perform public.avaliar_documento(v::uuid, 'ok', current_date - 30, 'apto');
  if (select x ->> 'aptidao' from jsonb_path_query(public.carregar(), '$.usuarios[*].docs[*]') x where x ->> 'id' = v) = 'apto' then certos := certos + 1; else falhas := falhas || ' atestado-nao-gravou'; end if;
  if public.ver_aberturas()::text like '%Ana Teste%' then certos := certos + 1; else falhas := falhas || ' abertura-sem-registro'; end if;
  t2 := public.inscrever(et, '', array[dep]);
  perform public.gravar_sorteio(et, '{"sistema":"saida","grupos":1}', jsonb_build_array(jsonb_build_array(t1, t2)));
  perform public.marcar_saida(et, t2);
  perform public.lancar_resultado(et, 'J1', t1, t2, true, '{"a":1,"b":0}');
  j := public.carregar() -> 'camps' -> 0 -> 'etapas' -> 0;
  if j -> 'saidas' ->> 0 = t2::text and (j -> 'res' -> 'J1' ->> 'ok')::boolean then certos := certos + 1; else falhas := falhas || ' sorteio-ou-resultado'; end if;

  -- perfis e exclusão de conta
  perform public.mudar_perfil(bia, 'ambos');
  if jsonb_array_length(public.buscar_pessoas('bia tes')) = 1 then certos := certos + 1; else falhas := falhas || ' perfil'; end if;
  begin perform public.excluir_pessoa(bia); falhas := falhas || ' excluiu-admin'; exception when raise_exception then certos := certos + 1; end;
  perform public.mudar_perfil(bia, 'associado');
  perform public.excluir_pessoa(bia);
  if public.carregar()::text not like '%Bia Teste%' and public.carregar()::text like '%Atleta removido%' then certos := certos + 1; else falhas := falhas || ' exclusao'; end if;

  -- Olimpíadas Empresariais: país numerado, limite por país e ordem de chegada
  camp := public.criar_campeonato('{"nome":"Teste Oli","evento":"olimpiadas","porPais":2,"modalidade":"areia","categoria":"Misto / livre","local":"x","max":2,"porEtapas":false,"ranking":[22,20],"resto":4,"regras":"","etapas":[{"data":"2099-02-01","inscAte":"2099-01-01","cfg":{}}]}');
  et := (jsonb_path_query_first(public.carregar(), '$.camps[*] ? (@.id == $c).etapas[0].id', jsonb_build_object('c', camp)) #>> '{}')::uuid;
  perform public.inscrever(et, 'testelandia', array[ana]); perform public.inscrever(et, 'Testelândia 7', array[dep]);
  if jsonb_path_query_array(public.carregar(), '$.camps[*] ? (@.id == $c).etapas[0].equipes[*].nome', jsonb_build_object('c', camp)) = '["Testelandia 1", "Testelandia 2"]' then certos := certos + 1; else falhas := falhas || ' pais'; end if;
  begin perform public.inscrever(et, 'Testelandia', array[adm]); falhas := falhas || ' limite-por-pais'; exception when raise_exception then certos := certos + 1; end;
  camp := public.criar_campeonato('{"nome":"Teste Corrida","evento":"olimpiadas","modalidade":"corrida","categoria":"Misto / livre","local":"x","max":1,"porEtapas":false,"ranking":[22,20],"resto":4,"regras":"","etapas":[{"data":"2099-02-01","inscAte":"2099-01-01","cfg":{}}]}');
  et := (jsonb_path_query_first(public.carregar(), '$.camps[*] ? (@.id == $c).etapas[0].id', jsonb_build_object('c', camp)) #>> '{}')::uuid;
  perform public.inscrever(et, 'Testelandia', array[ana, dep]);
  j := jsonb_path_query_array(public.carregar(), '$.camps[*] ? (@.id == $c).etapas[0].equipes[*].id', jsonb_build_object('c', camp));
  perform public.gravar_sorteio(et, '{"sistema":"chegada","grupos":1}', jsonb_build_array(j));
  perform public.marcar_saida(et, (j ->> 1)::uuid); perform public.encerrar_prova(et, true);
  begin perform public.marcar_saida(et, (j ->> 0)::uuid); falhas := falhas || ' chegada-depois-do-fim'; exception when raise_exception then certos := certos + 1; end;

  raise exception 'RESULTADO: % de 23 certos. Falhas:%', certos, coalesce(nullif(falhas, ''), ' nenhuma');
end $$;
