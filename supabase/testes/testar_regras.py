"""Testa o banco num PostgreSQL temporário, inclusive com tentativas de burlar as regras.
Uso: pip install pgserver "psycopg[binary]" e depois: python testar_regras.py <pasta-temporaria>"""
import datetime
import json
import sys
import threading
import uuid
from pathlib import Path
from time import time as agora

import pgserver
import psycopg
from psycopg.types.json import Jsonb

# Imita o que o Supabase já traz pronto (contas, arquivos e tipos de visitante).
IMITACAO = """
do $$ begin create role anon; create role authenticated; create role service_role bypassrls; exception when duplicate_object then null; end $$;
create schema auth; create schema storage;
create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, raw_user_meta_data jsonb default '{}', email_confirmed_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.claims', true), ''), '{}')::jsonb $$;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, unique (bucket_id, name));
alter table storage.objects enable row level security;
grant usage on schema auth, storage, public to anon, authenticated, service_role;
grant all on storage.objects to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
"""


def criar_banco(pasta, nome):
    uri = pgserver.get_server(str(pasta)).get_uri()
    with psycopg.connect(uri, autocommit=True) as adm:
        adm.execute(f"drop database if exists {nome} with (force)")
        adm.execute(f"create database {nome}")
    uri = uri.rsplit("/", 1)[0] + "/" + nome
    with psycopg.connect(uri, autocommit=True) as c:
        c.execute(IMITACAO)
        for m in sorted((Path(__file__).parent.parent / "migrations").glob("*.sql")):
            c.execute(m.read_text(encoding="utf-8").replace("America/Sao_Paulo", "BRT3"))  # este banco de teste não traz a lista de fusos
    return uri


def principal():
    uri = criar_banco(Path(sys.argv[1]) / "pg", "testes")
    con = psycopg.connect(uri, autocommit=True)
    conta = {"ok": 0, "falhas": 0}

    def como(uid, q, *p, papel=None, c=con, aal="aal2", senha_ha=0):
        with c.transaction():
            jwt = {"aal": aal, "amr": [{"method": "totp", "timestamp": agora()}, {"method": "password", "timestamp": agora() - senha_ha}]}
            c.execute("select set_config('request.claims', %s, true)", (json.dumps(jwt),))
            c.execute("select set_config('request.uid', %s, true)", (str(uid or ""),))
            c.execute(f"set local role {papel or ('authenticated' if uid else 'anon')}")
            cur = c.execute(q, p)
            return cur.fetchall() if cur.description else cur.rowcount

    def f(uid, nome, *p, **k):
        return como(uid, f"select public.{nome}({', '.join(['%s'] * len(p))})", *p, **k)[0][0]

    def confere(nome, veio, esperado=True):
        conta["ok" if veio == esperado else "falhas"] += 1
        if veio != esperado:
            print(f"FALHOU: {nome}: veio {veio!r}, esperado {esperado!r}")

    def barra(nome, trecho, fn, *a, **k):
        try:
            r = fn(*a, **k)
        except psycopg.Error as e:
            m = e.diag.message_primary or str(e)
            confere(f"{nome} ({m})", trecho in m)
        else:
            confere(nome, f"passou: {r!r}", "recusado")

    NEG = "permission denied"

    def cria(email, nome, mat, aprova=True, **extra):
        i = con.execute("insert into auth.users (email, raw_user_meta_data) values (%s, %s) returning id", (email, Jsonb({"nome": nome, "nasc": "1990-01-01", "matricula": mat, **extra}))).fetchone()[0]
        if aprova:
            con.execute("update public.perfis set situacao = 'ok' where id = %s", (i,))
        return i

    ana, bia, caio, adm = cria("ana@x.com", "Ana  Souza", "a1", admin=True), cria("bia@x.com", "Bia Lima", "a2"), cria("caio@x.com", "Caio Dias", "a3"), cria("adm@x.com", "Org CT", "adm")
    con.execute("update public.perfis set admin = true where id = %s", (adm,))
    confere("código desligado: a senha basta para administrar", len(f(adm, "carregar", aal="aal1")["usuarios"]) > 1)
    # daqui em diante, com o código religado, como vai ser quando o site valer
    con.execute("create or replace function privado.com_codigo() returns boolean language sql stable set search_path = '' as $$ select coalesce(auth.jwt() ->> 'aal', '') = 'aal2' $$")
    hoje = con.execute("select privado.hoje()").fetchone()[0].isoformat()

    # contas
    confere("cadastro não cria administrador", f(ana, "carregar")["usuarios"][0]["admin"], False)
    confere("nome limpo e matrícula maiúscula", [f(ana, "carregar")["usuarios"][0][k] for k in ("nome", "matricula")], ["Ana Souza", "A1"])
    barra("matrícula repetida", "duplicate key", cria, "z@x.com", "Zé Silva", "A1")
    barra("cadastro sem matrícula", "check", cria, "z@x.com", "Zé Silva", "")
    for t in ("perfis", "pessoas", "documentos", "campeonatos", "etapas", "equipes", "membros", "resultados", "aberturas"):
        for u in (None, ana, adm):
            barra(f"ler {t} direto", NEG, como, u, f"select * from public.{t}")
            barra(f"apagar {t} direto", NEG, como, u, f"delete from public.{t}")
    barra("virar admin", NEG, como, ana, "update public.perfis set admin = true")
    barra("visitante carrega", NEG, f, None, "carregar")
    barra("visitante busca", NEG, f, None, "buscar_pessoas", "ana")
    barra("função interna", NEG, como, ana, "select privado.usuario(%s)", bia)
    barra("função interna de trava", NEG, como, ana, "select privado.travar(%s)", uuid.uuid4())
    barra("conta inexistente", "Entre na sua conta", f, uuid.uuid4(), "carregar")

    # só admin
    base = {"nome": "Copa", "modalidade": "fut7", "categoria": "Masculino", "local": "Campo", "max": 3, "porEtapas": False, "ranking": [22, 20], "resto": 4, "regras": "",
            "etapas": [{"data": "2099-02-01", "inscAte": "2099-01-01", "cfg": {"pts": [3, 1, 0]}}]}
    u0 = uuid.uuid4()
    for nome, a in {"criar_campeonato": (Jsonb(base),), "nova_etapa": (u0, hoje, hoje, Jsonb({})), "excluir_etapa": (u0,), "excluir_campeonato": (u0,), "mudar_etapa": (u0, hoje, hoje, False), "mudar_pontos": (u0, [1], 1), "gravar_sorteio": (u0, Jsonb({}), Jsonb([])),
                    "desfazer_sorteio": (u0,), "marcar_saida": (u0, u0), "desfazer_saida": (u0,), "lancar_resultado": (u0, "x", u0, u0, True, Jsonb({})), "avaliar_documento": (u0, "ok")}.items():
        barra(f"associado chama {nome}", "Só a administração", f, ana, nome, *a)
        barra(f"visitante chama {nome}", NEG, f, None, nome, *a)

    def etapa(camp, i=0, quem=adm):
        return next(c for c in f(quem, "carregar")["camps"] if c["id"] == str(camp))["etapas"][i]

    # aprovação de cadastro
    novo = cria("novo@x.com", "Novo Teste", "n1", aprova=False, situacao="ok")
    camp0 = f(adm, "criar_campeonato", Jsonb(base))
    e0 = f(adm, "carregar")["camps"][0]["etapas"][0]["id"]
    t0 = f(ana, "inscrever", e0, "Aberta", [])
    tk0 = f(ana, "carregar")["camps"][0]["etapas"][0]["equipes"][0]["token"]
    c = f(novo, "carregar")
    confere("cadastro nasce pendente e não vê campeonatos", [c["usuarios"][0]["situacao"], c["camps"], c["pessoas"]], ["pendente", [], {}])
    NAO = "ainda não foi aprovado"
    for nome, a in {"buscar_pessoas": ("ana",), "novo_dependente": ("Fi Teste", "2012-01-01", "Filho(a)"), "inscrever": (e0, "Time", [novo]), "aceitar_convite": (tk0, [novo]), "adicionar_membro": (t0, novo, None, None),
                    "cancelar_inscricao": (t0,), "recusar_convite": (tk0,), "registrar_documento": (novo, "a", f"{novo}/a.pdf"), "remover_documento": (u0,), "remover_dependente": (u0,)}.items():
        barra(f"pendente chama {nome}", NAO, f, novo, nome, *a)
    barra("pendente envia arquivo", "row-level security", como, novo, "insert into storage.objects (bucket_id, name) values ('atestados', %s)", f"{novo}/a.pdf")
    barra("pendente se aprova", "Só a administração", f, novo, "avaliar_cadastro", novo, "ok")
    barra("associado aprova outro", "Só a administração", f, ana, "avaliar_cadastro", novo, "ok")
    barra("visitante aprova", NEG, f, None, "avaliar_cadastro", novo, "ok")
    barra("situação inventada", "inválida", f, adm, "avaliar_cadastro", novo, "admin")
    barra("bloquear administrador", "não pode ser mudado", f, adm, "avaliar_cadastro", adm, "recusado")
    confere("pendente não aparece na busca", f(ana, "buscar_pessoas", "novo tes"), [])
    f(adm, "avaliar_cadastro", novo, "ok")
    confere("aprovado vê campeonatos e aparece na busca", [len(f(novo, "carregar")["camps"]), len(f(ana, "buscar_pessoas", "novo tes"))], [1, 1])
    f(novo, "aceitar_convite", tk0, [novo])
    f(adm, "avaliar_cadastro", novo, "recusado")
    barra("bloqueado perde o acesso", NAO, f, novo, "inscrever", e0, "Time", [novo])
    confere("bloqueado não vê campeonatos", f(novo, "carregar")["camps"], [])
    f(adm, "excluir_campeonato", camp0)

    # dependentes
    dep = f(ana, "novo_dependente", "Léo Souza", "2012-05-05", "Filho(a)")
    barra("dependente sem sobrenome", "nome completo", f, ana, "novo_dependente", "Léo", "2012-05-05", "Filho(a)")
    barra("nascimento futuro", "nascimento", f, ana, "novo_dependente", "Léo Souza", "2100-05-05", "Filho(a)")
    barra("remover dependente de outro", "não encontrado", f, bia, "remover_dependente", dep)
    barra("remover a si mesmo como dependente", "não encontrado", f, ana, "remover_dependente", ana)
    confere("busca sem acento", [x["nome"] for x in f(bia, "buscar_pessoas", "leo so")], ["Léo Souza"])
    confere("busca não acha admin", f(bia, "buscar_pessoas", "org ct"), [])
    confere("busca curta", f(bia, "buscar_pessoas", "an"), [])
    confere("busca não vaza dados", sorted(f(bia, "buscar_pessoas", "ana")[0]), ["dep", "id", "nome"])

    # equipes e convites
    copa = f(adm, "criar_campeonato", Jsonb(base))
    et = etapa(copa)["id"]
    t1 = f(ana, "inscrever", et, "Brasil", [ana])
    barra("nome repetido", "equipe com este nome", f, bia, "inscrever", et, "brasil", [bia])
    barra("inscrever outra pessoa", "só pode inscrever", f, bia, "inscrever", et, "Chile", [caio])
    barra("mesma pessoa em duas equipes", "Ana Souza já está", f, ana, "inscrever", et, "Peru", [ana])
    barra("equipe sem nome", "nome da equipe", f, bia, "inscrever", et, " ", [bia])
    f(ana, "adicionar_membro", t1, bia, None, None)
    barra("convidar repetido", "já está na lista", f, ana, "adicionar_membro", t1, bia, None, None)
    barra("outro mexe na equipe", "Só o representante", f, caio, "adicionar_membro", t1, caio, None, None)
    barra("outro cancela", "Só o representante", f, caio, "cancelar_inscricao", t1)
    time = lambda q: next(t for t in etapa(copa, 0, q)["equipes"] if t["id"] == str(t1))
    confere("convidado recebe o link", bool(time(bia)["token"]))
    confere("de fora não vê o link", time(caio)["token"], None)
    tk = time(ana)["token"]
    f(ana, "adicionar_membro", t1, None, "Duda", "duda@x.com")
    confere("e-mail convidado oculto", [m["email"] for m in time(caio)["membros"]], [None] * 3)
    confere("representante vê o e-mail", time(ana)["membros"][2]["email"], "duda@x.com")
    barra("passar do limite", "Não há mais vagas", f, ana, "adicionar_membro", t1, caio, None, None)
    barra("equipe cheia pelo link", "Não há vaga", f, caio, "aceitar_convite", tk, [caio])
    barra("aceitar por outra pessoa", "só pode inscrever", f, bia, "aceitar_convite", tk, [ana])
    barra("link errado", "não vale mais", f, bia, "aceitar_convite", "x", [bia])
    confere("ver convite sem entrar", f(None, "ver_convite", tk)["equipe_nome"], "Brasil")
    confere("ver convite errado", f(None, "ver_convite", "nada"), None)
    f(bia, "aceitar_convite", tk, [bia])
    confere("aceite confirmado", [m["st"] for m in time(bia)["membros"]], ["ok", "pend", "ok"])
    duda = cria("DUDA@x.com", "Duda Reis", "a4")
    dd = f(duda, "novo_dependente", "Nina Reis", "2012-01-01", "Filho(a)")
    con.execute("update auth.users set email_confirmed_at = null where id = %s", (duda,))
    barra("e-mail não confirmado não usa convite", "Não há vaga", f, duda, "aceitar_convite", tk, [duda])
    con.execute("update auth.users set email_confirmed_at = now() where id = %s", (duda,))
    barra("dois numa vaga", "Não há vaga", f, duda, "aceitar_convite", tk, [duda, dd])
    f(duda, "aceitar_convite", tk, [dd])
    confere("só o dependente entrou", [m["nome"] for m in time(ana)["membros"]], ["Ana Souza", "Bia Lima", "Nina Reis"])
    barra("dependente inscrito não sai", "está inscrito", f, duda, "remover_dependente", dd)
    barra("outro remove membro", "Só o representante", f, caio, "remover_membro", time(ana)["membros"][1]["id"])
    f(ana, "remover_membro", time(ana)["membros"][1]["id"])
    f(ana, "adicionar_membro", t1, bia, None, None)
    f(bia, "recusar_convite", tk)
    confere("recusa registrada", [m["st"] for m in time(ana)["membros"]], ["ok", "ok", "nao"])
    f(ana, "adicionar_membro", t1, None, "Sem conta", None)
    f(caio, "aceitar_convite", tk, [caio])
    confere("vaga por link ocupada", [m["nome"] for m in time(ana)["membros"] if m["st"] != "nao"], ["Ana Souza", "Nina Reis", "Caio Dias"])

    # encerramento e sorteio
    t2 = f(bia, "inscrever", et, "Chile", [bia])
    f(adm, "mudar_etapa", et, "2099-02-01", "2099-01-01", True)
    barra("inscrição encerrada", "encerradas", f, ana, "inscrever", et, "Peru", [dep])
    barra("mudar equipe depois de encerrar", "encerradas", f, ana, "cancelar_inscricao", t1)
    t3 = f(adm, "inscrever", et, "Peru", [])
    barra("sorteio com equipe de fora", "inscrições mudaram", f, adm, "gravar_sorteio", et, Jsonb({}), Jsonb([[str(t1), str(u0)]]))
    barra("sorteio com repetida", "inscrições mudaram", f, adm, "gravar_sorteio", et, Jsonb({}), Jsonb([[str(t1), str(t1)]]))
    f(adm, "gravar_sorteio", et, Jsonb({"sistema": "saida", "grupos": 1}), Jsonb([[str(t1), str(t2), str(t3)]]))
    barra("sortear de novo por cima", "já foi feito", f, adm, "gravar_sorteio", et, Jsonb({}), Jsonb([[str(t1), str(t2)]]))
    barra("admin mexe em equipe sorteada", "já foi feito", f, adm, "cancelar_inscricao", t1)
    barra("aceitar depois do sorteio", "já foi feito", f, ana, "aceitar_convite", tk, [dep])
    f(adm, "marcar_saida", et, t2); f(adm, "marcar_saida", et, t2); f(adm, "marcar_saida", et, t1)
    confere("saídas em ordem, sem repetir", etapa(copa)["saidas"], [str(t2), str(t1)])
    barra("último não sai", "já terminou", f, adm, "marcar_saida", et, t3)
    f(adm, "desfazer_saida", et)
    confere("desfazer saída", etapa(copa)["saidas"], [str(t2)])
    f(adm, "lancar_resultado", et, "J1", t1, t2, True, Jsonb({"a": 1, "b": 0, "ev": []}))
    f(adm, "lancar_resultado", et, "J2", t1, t3, True, Jsonb({"a": 2, "b": 0}))
    s1 = etapa(copa)["res"]["J1"]["seq"]
    f(adm, "lancar_resultado", et, "J1", t1, t2, True, Jsonb({"a": 3, "b": 0}))
    r = etapa(copa, 0, ana)["res"]
    confere("corrigir placar mantém a ordem", (r["J1"]["seq"], r["J1"]["a"], r["J2"]["seq"] > s1), (s1, 3, True))
    f(adm, "lancar_resultado", et, "J1", t1, t2, False, Jsonb({"hora": "19:00"}))
    confere("apagar resultado deixa a agenda", [etapa(copa)["res"]["J1"].get(k) for k in ("ok", "a", "hora")], [False, None, "19:00"])
    barra("resultado de equipe de fora", "mudaram", f, adm, "lancar_resultado", et, "J9", t1, u0, True, Jsonb({}))
    f(adm, "desfazer_sorteio", et)
    confere("desfazer limpa tudo", [etapa(copa)[k] for k in ("sorteio", "saidas", "res")], [None, [], {}])

    # truco por etapas: uma de cada vez, dupla, e disputa pela última vaga ao mesmo tempo
    tr = f(adm, "criar_campeonato", Jsonb({**base, "nome": "Truco", "modalidade": "truco", "max": 2, "porEtapas": True, "etapas": base["etapas"] * 2}))
    e1, e2 = etapa(tr)["id"], etapa(tr, 1)["id"]
    barra("segunda etapa ainda fechada", "encerradas", f, ana, "inscrever", e2, "", [ana])
    barra("três na dupla", "limite é de 2", f, duda, "inscrever", e1, "", [duda, dd, f(duda, "novo_dependente", "Rui Reis", "2012-01-01", "Filho(a)")])
    d1 = f(ana, "inscrever", e1, "", [ana])
    k1 = etapa(tr, 0, ana)["equipes"][0]["token"]
    saiu = []

    def tenta(u):
        with psycopg.connect(uri, autocommit=True) as c:
            try:
                como(u, "select public.aceitar_convite(%s, %s)", k1, [u], c=c)
                saiu.append("ok")
            except psycopg.Error as e:
                saiu.append(e.diag.message_primary)
    ts = [threading.Thread(target=tenta, args=(u,)) for u in (bia, caio, duda)]
    [t.start() for t in ts]; [t.join() for t in ts]
    confere("três tentam a última vaga, um entra", (saiu.count("ok"), len(etapa(tr)["equipes"][0]["membros"])), (1, 2))
    pk = f(adm, "criar_campeonato", Jsonb({**base, "nome": "Poker", "modalidade": "poker", "max": 1}))
    f(ana, "inscrever", etapa(pk)["id"], "", [ana, dep])
    confere("individual vira uma inscrição por pessoa", len(etapa(pk)["equipes"]), 2)
    barra("link não vale em individual", "individual", f, bia, "aceitar_convite", etapa(pk, 0, ana)["equipes"][0]["token"], [bia])
    vence = f(adm, "criar_campeonato", Jsonb({**base, "nome": "Vencida", "etapas": [{"data": "2020-02-01", "inscAte": "2020-01-01", "cfg": {}}]}))
    barra("prazo vencido", "encerradas", f, bia, "inscrever", etapa(vence)["id"], "Equador", [bia])
    f(adm, "mudar_pontos", tr, [10, 5], 1)
    confere("pontos mudados", next(c for c in f(ana, "carregar")["camps"] if c["id"] == str(tr))["ranking"], [10, 5])
    f(adm, "nova_etapa", tr, "2099-05-01", "2099-04-01", Jsonb({}))
    confere("etapa nova", etapa(tr, 2)["n"], 3)
    barra("associado exclui etapa", "Só a administração", f, ana, "excluir_etapa", etapa(tr, 2)["id"])
    ids = [etapa(tr, k)["id"] for k in range(3)]
    f(adm, "excluir_etapa", ids[1])
    camp_tr = next(c for c in f(adm, "carregar")["camps"] if c["id"] == str(tr))
    confere("etapa do meio sai e as outras mudam de número", [(e["id"], e["n"]) for e in camp_tr["etapas"]], [(ids[0], 1), (ids[2], 2)])
    confere("inscrições da etapa saem junto", con.execute("select count(*) from public.equipes where etapa_id = %s", (ids[1],)).fetchone()[0], 0)
    barra("etapa já excluída", "não existe", f, adm, "excluir_etapa", ids[1])
    f(adm, "excluir_etapa", ids[0])
    barra("única etapa fica", "única etapa", f, adm, "excluir_etapa", ids[2])

    # atestados
    arq = f"{ana}/a.pdf"
    ins = "insert into storage.objects (bucket_id, name) values ('atestados', %s)"
    le = lambda u: len(como(u, "select 1 from storage.objects where name = %s", arq))
    barra("registrar sem enviar", "não chegou", f, ana, "registrar_documento", ana, "a.pdf", arq)
    como(ana, ins, arq)
    barra("enviar na pasta de outro", "row-level security", como, bia, ins, f"{ana}/b.pdf")
    barra("visitante envia", "row-level security", como, None, ins, "x/b.pdf")
    f(ana, "registrar_documento", dep, "a.pdf", arq, Jsonb({"data": "2026-01-10", "apto": "apto", "nome": True, "prazo": 9999, "nota": "<b>x</b>", "texto": "segredo", "duvida": "sim"}))
    lido = f(ana, "carregar")["usuarios"][0]["dependentes"][0]["docs"][0]
    confere("leitura guarda só os campos esperados", lido["leitura"], {"data": "2026-01-10", "apto": "apto", "nome": True, "prazo": None, "nota": None, "duvida": False})
    confere("leitura não aprova sozinha", [lido["st"], lido["emissao"], lido["aptidao"]], ["analise", None, None])
    for ruim, quer in ((None, None), ([1], None), ({"data": "2026-02-31"}, None), ({"data": "2999-01-01"}, None), ({"data": {"a": 1}}, None)):
        r = con.execute("select privado.leitura_limpa(%s)", (None if ruim is None else Jsonb(ruim),)).fetchone()[0]
        confere(f"leitura estranha {ruim}", r and r["data"], quer)
    barra("registrar para pessoa de outro", "não é da sua conta", f, bia, "registrar_documento", dep, "a.pdf", arq)
    barra("usar arquivo de outro", "não chegou", f, bia, "registrar_documento", bia, "a.pdf", arq)
    confere("quem lê o atestado sem passar pelo registro", [le(u) for u in (ana, adm, bia, None)], [1, 0, 0, 0])
    confere("atestado não aparece para outros", "a.pdf" in str(f(bia, "carregar")), False)
    confere("matrícula e e-mail não aparecem para outros", [x in str(f(bia, "carregar")) for x in ("A1'", "ana@x.com", "1990-01-01")], [False, False, True])
    doc = f(ana, "carregar")["usuarios"][0]["dependentes"][0]["docs"][0]["id"]
    barra("outro abre o atestado", "Só a administração", f, bia, "abrir_documento", doc)
    barra("visitante abre o atestado", NEG, f, None, "abrir_documento", doc)
    barra("admin sem código abre o atestado", "Só a administração", f, adm, "abrir_documento", doc, aal="aal1")
    confere("dono abre sem registro", [f(ana, "abrir_documento", doc), f(adm, "ver_aberturas")], [arq, []])
    confere("admin abre e fica registrado", [f(adm, "abrir_documento", doc), le(adm), le(bia)], [arq, 1, 0])
    confere("sem código, nem com registro recente", len(como(adm, "select 1 from storage.objects where name = %s", arq, aal="aal1")), 0)
    ab = f(adm, "ver_aberturas")
    confere("registro diz quem, de quem e o arquivo", [(x["quem"], x["pessoa"], x["arquivo"]) for x in ab], [("Org CT", "Léo Souza", "a.pdf")])
    barra("associado vê os registros", "Só a administração", f, ana, "ver_aberturas")
    confere("dono vê que foi aberto", bool(f(ana, "carregar")["usuarios"][0]["dependentes"][0]["docs"][0]["aberto"]))
    con.execute("update public.aberturas set em = now() - interval '2 minutes'")
    confere("a liberação vence", le(adm), 0)
    confere("admin não apaga atestado de quem não está saindo", [f(adm, "abrir_documento", doc), como(adm, "delete from storage.objects where name = %s", arq)], [arq, 0])
    barra("aprovar sem data", "Informe a data", f, adm, "avaliar_documento", doc, "ok")
    barra("aprovar sem aptidão", "Informe a data", f, adm, "avaliar_documento", doc, "ok", hoje)
    barra("aprovar quem não está apto", "Informe a data", f, adm, "avaliar_documento", doc, "ok", hoje, "inapto")
    barra("data no futuro", "depois de hoje", f, adm, "avaliar_documento", doc, "ok", datetime.date.today() + datetime.timedelta(days=2), "apto")
    barra("ano errado", "Confira o ano", f, adm, "avaliar_documento", doc, "ok", datetime.date(1926, 1, 1), "apto")
    barra("situação inventada", "Situação inválida", f, adm, "avaliar_documento", doc, "talvez", hoje, "apto")
    barra("dono aprova o próprio atestado", "Só a administração", f, ana, "avaliar_documento", doc, "ok", hoje, "apto")
    barra("documento que não existe", "não encontrado", f, adm, "avaliar_documento", uuid.uuid4(), "ok", hoje, "apto")
    ficha = lambda: [f(ana, "carregar")["usuarios"][0]["dependentes"][0]["docs"][0][k] for k in ("st", "emissao", "aptidao")]
    f(adm, "avaliar_documento", doc, "nao", hoje, "inapto"); confere("não apto", ficha(), ["nao", str(hoje), "inapto"])
    f(adm, "avaliar_documento", doc, "nao"); confere("arquivo recusado", ficha(), ["nao", None, None])
    f(adm, "avaliar_documento", doc, "ok", datetime.date(2026, 1, 10), "restricao"); confere("atestado aprovado", ficha(), ["ok", "2026-01-10", "restricao"])
    barra("outro remove documento", "não encontrado", f, bia, "remover_documento", doc)
    confere("outro não apaga o arquivo", como(bia, "delete from storage.objects where name = %s", arq), 0)
    f(ana, "remover_documento", doc)
    confere("dono apaga o arquivo", como(ana, "delete from storage.objects where name = %s", arq), 1)
    confere("o registro fica mesmo sem o arquivo", len(f(adm, "ver_aberturas")), 2)

    # código no celular
    COD = "código do celular"
    c = f(adm, "carregar", aal="aal1")
    confere("admin sem código só recebe os próprios dados", [len(c["usuarios"]), c["camps"], c["pessoas"], c["usuarios"][0]["admin"]], [1, [], {}, True])
    for nome, a in {"criar_campeonato": (Jsonb(base),), "avaliar_cadastro": (novo, "ok"), "mudar_perfil": (ana, "admin"), "excluir_pessoa": (ana,), "preparar_exclusao": (ana,), "ver_aberturas": ()}.items():
        barra(f"admin sem código chama {nome}", "Só a administração", f, adm, nome, *a, aal="aal1")
    barra("admin sem código busca pessoas", COD, f, adm, "buscar_pessoas", "ana", aal="aal1")
    confere("associado não precisa de código", len(f(ana, "carregar", aal="aal1")["camps"]) > 0)

    # perfis
    for nome, a in {"mudar_perfil": (ana, "admin"), "excluir_pessoa": (bia,), "preparar_exclusao": (bia,)}.items():
        barra(f"associado chama {nome}", "Só a administração", f, ana, nome, *a)
        barra(f"visitante chama {nome}", NEG, f, None, nome, *a)
    barra("perfil inventado", "inválido", f, adm, "mudar_perfil", ana, "dono")
    barra("perfil vazio", "inválido", f, adm, "mudar_perfil", ana, None)
    barra("perfil de quem não foi aprovado", "Aprove o cadastro", f, adm, "mudar_perfil", novo, "admin")
    barra("admin tira o próprio acesso", "próprio acesso", f, adm, "mudar_perfil", adm, "associado")
    f(adm, "mudar_perfil", adm, "ambos")
    confere("administrador que joga aparece na busca", [x["nome"] for x in f(bia, "buscar_pessoas", "org ct")], ["Org CT"])
    cj = f(adm, "criar_campeonato", Jsonb({**base, "nome": "Dos dois"}))
    tj = f(adm, "inscrever", etapa(cj)["id"], "Diretoria", [adm])
    confere("administrador que joga se inscreve", [m["nome"] for m in etapa(cj, 0, bia)["equipes"][0]["membros"]], ["Org CT"])
    f(adm, "mudar_perfil", adm, "admin")
    confere("só administrador some da busca", f(bia, "buscar_pessoas", "org ct"), [])
    f(adm, "mudar_perfil", ana, "admin")
    confere("promovida administra", len(f(ana, "carregar")["usuarios"]) > 1)
    confere("promovida precisa do código", len(f(ana, "carregar", aal="aal1")["usuarios"]), 1)
    barra("excluir administrador direto", "Mude o perfil", f, adm, "excluir_pessoa", ana)
    barra("preparar exclusão de administrador", "Mude o perfil", f, adm, "preparar_exclusao", ana)
    barra("administrador exclui a própria conta", "Administradores não excluem", f, ana, "excluir_minha_conta")
    f(adm, "mudar_perfil", ana, "associado")
    barra("rebaixada perde o acesso", "Só a administração", f, ana, "mudar_perfil", ana, "admin")
    f(adm, "excluir_campeonato", cj)

    # excluir a própria conta e excluir outra pessoa
    eva, leo, gil = cria("eva@x.com", "Eva Prado", "e1"), cria("leo@x.com", "Leo Ramos", "e2"), cria("gil@x.com", "Gil Prado", "e3")
    ef = f(eva, "novo_dependente", "Bento Prado", "2013-01-01", "Filho(a)")
    cs = f(adm, "criar_campeonato", Jsonb({**base, "nome": "Sorteado", "modalidade": "truco", "max": 2}))
    es = etapa(cs)["id"]
    s1, s2 = f(eva, "inscrever", es, "", [eva, ef]), f(leo, "inscrever", es, "", [leo])
    f(adm, "gravar_sorteio", es, Jsonb({"sistema": "saida", "grupos": 1}), Jsonb([[str(s1), str(s2)]]))
    ca = f(adm, "criar_campeonato", Jsonb({**base, "nome": "Aberto"}))
    ea = etapa(ca)["id"]
    a1 = f(eva, "inscrever", ea, "Com outros", [eva])
    f(eva, "adicionar_membro", a1, leo, None, None)
    f(leo, "aceitar_convite", next(t for t in etapa(ca, 0, eva)["equipes"] if t["id"] == str(a1))["token"], [leo])
    f(gil, "inscrever", ea, "Só do Gil", [gil])
    a3 = f(bia, "inscrever", ea, "Da Bia", [bia])
    f(bia, "adicionar_membro", a3, None, "Eva", "EVA@x.com")
    arqe = f"{eva}/e.pdf"
    como(eva, ins, arqe)
    f(eva, "registrar_documento", eva, "e.pdf", arqe)
    barra("visitante exclui conta", NEG, f, None, "excluir_minha_conta")
    barra("excluir sem digitar a senha de novo", "Digite sua senha", f, eva, "excluir_minha_conta", senha_ha=3600)
    barra("excluir com arquivo ainda guardado", "Ainda há atestados", f, eva, "excluir_minha_conta")
    como(eva, "delete from storage.objects where name = %s", arqe)
    f(eva, "excluir_minha_conta")
    tudo = json.dumps(f(adm, "carregar"), ensure_ascii=False)
    confere("nada da pessoa sobra", [x in tudo for x in ("Eva", "Bento", "eva@x.com", str(eva), str(ef))], [False] * 5)
    confere("conta apagada", con.execute("select count(*) from auth.users where id = %s", (eva,)).fetchone()[0], 0)
    eqs = etapa(cs)["equipes"]
    ns = [m["nome"] for t in eqs if t["id"] == str(s1) for m in t["membros"]]
    confere("sorteio continua, sem os nomes", [len(eqs), all(n.startswith("Atleta removido ") for n in ns), len(ns)], [2, True, 2])
    eqs = {t["nome"]: t for t in etapa(ca)["equipes"]}
    confere("equipe passa para outro atleta", [eqs["Com outros"]["rep"], [m["nome"] for m in eqs["Com outros"]["membros"]]], [str(leo), ["Leo Ramos"]])
    confere("convite por e-mail some", len(eqs["Da Bia"]["membros"]), 1)
    barra("sessão antiga de conta excluída", "Entre na sua conta", f, eva, "carregar")
    barra("excluir de novo", "Entre na sua conta", f, eva, "excluir_minha_conta")
    arqg, solto = f"{gil}/g.pdf", f"{gil}/solto.pdf"
    como(gil, ins, arqg); como(gil, ins, solto)
    f(gil, "registrar_documento", gil, "g.pdf", arqg)
    barra("admin exclui com arquivo guardado", "Ainda há atestados", f, adm, "excluir_pessoa", gil)
    barra("admin exclui a si mesmo", "própria conta", f, adm, "excluir_pessoa", adm)
    barra("excluir quem não existe", "não existe mais", f, adm, "excluir_pessoa", u0)
    confere("preparar devolve todos os arquivos", sorted(f(adm, "preparar_exclusao", gil)), sorted([arqg, solto]))
    confere("e deixa registrado", sum(x["pessoa"] == "Gil Prado" for x in f(adm, "ver_aberturas")), 2)
    confere("outro admin não aproveita a liberação", como(bia, "delete from storage.objects where name = %s", arqg), 0)
    confere("admin apaga os arquivos", como(adm, "delete from storage.objects where name = any(%s)", [arqg, solto]), 2)
    f(adm, "excluir_pessoa", gil)
    confere("equipe só dele é cancelada", "Só do Gil" in {t["nome"] for t in etapa(ca)["equipes"]}, False)
    confere("pessoa excluída", any(u["id"] == str(gil) for u in f(adm, "carregar")["usuarios"]), False)
    f(adm, "excluir_campeonato", cs); f(adm, "excluir_campeonato", ca)

    # Olimpíadas Empresariais: modalidades, países numerados, limite por país e ordem de chegada
    oli = lambda **k: f(adm, "criar_campeonato", Jsonb({**base, "nome": "Oli", "evento": "olimpiadas", **k}))
    for m in ("futebol", "futebolf", "volei", "basquete", "areia", "beach", "tenismesa", "tenismesa_d", "tenis", "tenis_d", "atletismo", "natacao_e", "corrida", "bike_e", "extra1", "extra2_d", "extra2_i"):
        f(adm, "excluir_campeonato", oli(modalidade=m))
    for m in ("tenis_e", "futebol_d", "areia_d", "extra3", "truco_d", "corrida_d", "xcampo"):
        barra(f"modalidade {m}", "campeonatos_modalidade_check", oli, modalidade=m)
    barra("evento inventado", "evento_check", f, adm, "criar_campeonato", Jsonb({**base, "evento": "outro"}))
    confere("jeito de disputar", [con.execute("select privado.tipo(%s)", (m,)).fetchone()[0] for m in ("areia", "tenis", "tenis_d", "corrida_e", "extra1", "extra1_i", "truco", "poker", "campo")],
            ["dupla", "individual", "dupla", "equipe", "equipe", "individual", "dupla", "individual", "equipe"])
    ar = oli(modalidade="areia", max=2, porPais=3)
    ear = etapa(ar)["id"]
    ps = [cria(f"p{k}@x.com", f"Atleta {chr(65 + k)} Um", f"p{k}") for k in range(9)]
    barra("sem país", "país ou a equipe", f, ps[0], "inscrever", ear, " ", [ps[0]])
    barra("país grande demais", "país ou a equipe", f, ps[0], "inscrever", ear, "x" * 25, [ps[0]])
    barra("sem atleta", "quem vai participar", f, ps[0], "inscrever", ear, "Brasil", [])
    br = [f(ps[0], "inscrever", ear, "Brasil", [ps[0]]), f(ps[1], "inscrever", ear, "brasil", [ps[1]]), f(ps[2], "inscrever", ear, " BRASIL  1 ", [ps[2]])]
    nomes = lambda cc: [(t["nome"], t["pais"]) for t in etapa(cc)["equipes"]]
    confere("Brasil 1, 2 e 3", nomes(ar), [("Brasil 1", "Brasil"), ("Brasil 2", "Brasil"), ("Brasil 3", "Brasil")])
    barra("quarta do mesmo país", "já tem 3 de 3", f, ps[3], "inscrever", ear, "Brasil", [ps[3]])
    f(ps[1], "cancelar_inscricao", br[1])
    f(ps[3], "inscrever", ear, "Brasil", [ps[3]])
    confere("a vaga que abriu volta a ser usada", sorted(n for n, _ in nomes(ar)), ["Brasil 1", "Brasil 2", "Brasil 3"])
    su = oli(modalidade="corrida", max=1)
    esu = etapa(su)["id"]
    for k, pais in enumerate(("suécia", "Brásil", "Itália")):
        f(ps[k], "inscrever", esu, pais, [ps[k]])
    confere("individual guarda o país, com a grafia já usada", nomes(su), [("Suécia", "Suécia"), ("Brasil", "Brasil"), ("Itália", "Itália")])
    cc = next(c for c in f(ps[5], "carregar")["camps"] if c["id"] == str(ar))
    confere("evento e limite chegam ao aplicativo", [cc["evento"], cc["porPais"]], ["olimpiadas", 3])
    confere("convite diz o evento", f(None, "ver_convite", etapa(ar, 0, adm)["equipes"][0]["token"])["evento"], "olimpiadas")
    ids = [t["id"] for t in etapa(su)["equipes"]]
    barra("encerrar antes do sorteio", "ordem de chegada", f, adm, "encerrar_prova", esu, True)
    f(adm, "gravar_sorteio", esu, Jsonb({"sistema": "chegada", "grupos": 1}), Jsonb([ids]))
    barra("encerrar sem ninguém", "quem chegou", f, adm, "encerrar_prova", esu, True)
    barra("associado encerra", "Só a administração", f, ps[0], "encerrar_prova", esu, True)
    barra("visitante encerra", NEG, f, None, "encerrar_prova", esu, True)
    f(adm, "marcar_saida", esu, ids[2])
    f(adm, "encerrar_prova", esu, True)
    barra("chegada depois de encerrar", "já terminou", f, adm, "marcar_saida", esu, ids[0])
    f(adm, "encerrar_prova", esu, False)
    f(adm, "marcar_saida", esu, ids[0]); f(adm, "marcar_saida", esu, ids[1])
    confere("todos podem chegar", etapa(su)["saidas"], [ids[2], ids[0], ids[1]])
    confere("reabrir tira o encerramento", etapa(su)["cfg"].get("fim"), None)
    confere("torneio anual continua anual", {c["evento"] for c in f(adm, "carregar")["camps"] if c["nome"] != "Oli"}, {"anuais"})
    f(adm, "excluir_campeonato", ar); f(adm, "excluir_campeonato", su)

    # apagar a conta leva os dados pessoais e não vira vaga aberta
    con.execute("delete from auth.users where id = %s", (caio,))
    confere("conta apagada some da busca", f(ana, "buscar_pessoas", "caio"), [])
    confere("sem vaga aberta por engano", con.execute("select count(*) from public.membros where aberto").fetchone()[0], 0)
    f(adm, "excluir_campeonato", copa)
    confere("campeonato excluído", any(c["id"] == str(copa) for c in f(ana, "carregar")["camps"]), False)

    print(f"{conta['ok']} testes certos, {conta['falhas']} com falha")
    sys.exit(1 if conta["falhas"] else 0)


if __name__ == "__main__":
    principal()
