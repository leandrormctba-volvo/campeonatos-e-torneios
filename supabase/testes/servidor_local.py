"""Servidor de teste: entrega o aplicativo e imita o pedaço do Supabase que ele usa, com o banco e as regras de verdade.
Só para desenvolvimento, em http://127.0.0.1:8791/ . As contas são inventadas e somem a cada início.
Uso: python servidor_local.py <pasta-temporaria>"""
import base64
import json
import re
import sys
import time
import uuid
from email import message_from_bytes
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qsl, unquote, urlsplit

import psycopg
from psycopg.types.json import Jsonb

from testar_regras import criar_banco

RAIZ = Path(__file__).resolve().parents[2]
URI = criar_banco(Path(sys.argv[1]) / "pg", "servidor")
SENHAS, ARQUIVOS, LINKS, CONFIRMAR = {}, {}, {}, {"ligado": False}
FATORES = {}  # código no celular: conta -> fatores. Aqui o código certo é sempre 123456


def token(uid, aal="aal1"):
    b = lambda d: base64.urlsafe_b64encode(json.dumps(d).encode()).rstrip(b"=").decode()
    return f"{b({'alg': 'HS256', 'typ': 'JWT'})}.{b({'sub': uid, 'role': 'authenticated', 'exp': int(time.time()) + 3600, 'aal': aal, 'amr': [{'method': 'password', 'timestamp': int(time.time())}]})}.dGVzdGVz"


class H(SimpleHTTPRequestHandler):
    def __init__(self, *a):
        super().__init__(*a, directory=str(RAIZ))

    def log_message(self, *a):
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def manda(self, code, obj=None, tipo="application/json"):
        b = obj if isinstance(obj, bytes) else json.dumps(obj, default=str).encode()
        self.send_response(code)
        self.send_header("Content-Type", tipo)
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def jwt(self):
        p = (self.headers.get("Authorization") or "").replace("Bearer ", "").split(".")
        return json.loads(base64.urlsafe_b64decode(p[1] + "==")) if len(p) == 3 else {}

    def uid(self):
        return self.jwt().get("sub")

    def sql(self, q, p=()):
        u = self.uid()
        with psycopg.connect(URI) as c:
            c.execute("select set_config('request.uid', %s, true)", (u or "",))
            c.execute("select set_config('request.claims', %s, true)", (json.dumps(self.jwt()),))
            c.execute("set local role " + ("authenticated" if u else "anon"))
            cur = c.execute(q, p)
            return cur.fetchall() if cur.description else cur.rowcount

    def rest(self, u, corpo):
        f = u.path.split("/rest/v1/rpc/")[1]
        assert re.fullmatch(r"[a-z_]+", f)
        a = json.loads(corpo or "{}")
        with psycopg.connect(URI) as c:
            nomes, tipos = c.execute("select proargnames, proargtypes::regtype[]::text[] from pg_proc where proname = %s and pronamespace = 'public'::regnamespace", (f,)).fetchone()
        t = dict(zip(nomes or [], tipos))
        assert set(a) == set(t), (a, t)  # o Supabase também exige os nomes certos
        r = self.sql(f"select public.{f}({', '.join(f'{k} => %s::{t[k]}' for k in a)})", [Jsonb(v) if t[k] == "jsonb" else v for k, v in a.items()])[0][0]
        return self.manda(200, r if r != "" else None)

    def auth(self, u, corpo):
        rota, d = u.path.split("/auth/v1/")[1], json.loads(corpo or "{}")
        user = lambda i, e: {"id": i, "aud": "authenticated", "role": "authenticated", "email": e, "user_metadata": {}, "app_metadata": {}, "identities": [{"id": i}], "factors": FATORES.get(i, []), "created_at": "2026-01-01T00:00:00Z"}
        sess = lambda i, e, aal="aal1": {"access_token": token(i, aal), "token_type": "bearer", "expires_in": 3600, "expires_at": int(time.time()) + 3600, "refresh_token": f"{i}|{aal}", "user": user(i, e)}
        if rota == "signup":
            e = d["email"].lower()
            if e in SENHAS:
                return self.manda(422, {"code": 422, "error_code": "user_already_exists", "msg": "User already registered"})
            i = str(uuid.uuid4())
            try:
                with psycopg.connect(URI, autocommit=True) as c:
                    c.execute("insert into auth.users (id, email, raw_user_meta_data) values (%s, %s, %s)", (i, e, Jsonb(d.get("data") or {})))
            except psycopg.Error:
                return self.manda(500, {"code": 500, "error_code": "unexpected_failure", "msg": "Database error saving new user"})
            SENHAS[e] = (i, d["password"])
            return self.manda(200, user(i, e) if CONFIRMAR["ligado"] else sess(i, e))
        if rota == "token" and "refresh_token" in d:
            i, aal = d["refresh_token"].split("|")
            e = next((e for e, (x, _) in SENHAS.items() if x == i), "")
            return self.manda(200, sess(i, e, aal if any(f["status"] == "verified" for f in FATORES.get(i, [])) else "aal1"))
        if rota == "token":
            i, s = SENHAS.get(d.get("email", "").lower(), (None, None))
            return self.manda(200, sess(i, d["email"])) if i and s == d["password"] else self.manda(400, {"code": 400, "error_code": "invalid_credentials", "msg": "Invalid login credentials"})
        eu = self.uid()
        email = next((e for e, (i, _) in SENHAS.items() if i == eu), "")
        if rota.startswith("factors") and eu:
            p, meus = rota.split("/"), FATORES.setdefault(eu, [])
            if self.command == "DELETE":
                f = next(f for f in meus if f["id"] == p[1])
                if f["status"] == "verified" and self.jwt().get("aal") != "aal2":
                    return self.manda(422, {"code": 422, "error_code": "insufficient_aal", "msg": "AAL2 required to unenroll verified factor"})
                meus.remove(f)
                return self.manda(200, {"id": p[1]})
            if len(p) == 1:
                f = {"id": str(uuid.uuid4()), "friendly_name": d["friendly_name"], "factor_type": "totp", "status": "unverified"}
                meus.append(f)
                svg = '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 4"><path fill="#000" d="M0 0h2v2H0zM3 0h1v1H3zM2 2h1v1H2zM0 3h1v1H0zM3 3h1v1H3z"/></svg>'
                return self.manda(200, {"id": f["id"], "type": "totp", "friendly_name": f["friendly_name"], "totp": {"qr_code": svg, "secret": "CHAVEDETESTE", "uri": "otpauth://totp/teste?secret=CHAVEDETESTE"}})
            if p[2] == "challenge":
                return self.manda(200, {"id": str(uuid.uuid4()), "type": "totp", "expires_at": int(time.time()) + 300})
            if d["code"] != "123456":
                return self.manda(422, {"code": 422, "error_code": "mfa_verification_failed", "msg": "Invalid TOTP code entered"})
            next(f for f in meus if f["id"] == p[1])["status"] = "verified"
            return self.manda(200, sess(eu, email, "aal2"))
        if rota == "user" and eu:
            if self.command == "PUT":
                SENHAS[email] = (eu, d["password"])
            return self.manda(200, user(eu, email))
        return self.manda(200, {}) if rota in ("logout", "recover") else self.manda(401, {"msg": "sem sessão"})

    def arquivos(self, u, corpo):
        r = unquote(u.path.split("/storage/v1/object/")[1])
        if r.startswith("sign/"):  # link temporário: só sai se a regra do banco deixar ler o arquivo
            r = r[5:]
            if self.command == "GET":
                b = ARQUIVOS.get(r) if dict(parse_qsl(u.query)).get("token") == LINKS.get(r) else None
                return self.manda(200, b, "application/pdf") if b else self.manda(400, {"message": "link inválido"})
            if not self.sql("select 1 from storage.objects where bucket_id = %s and name = %s", tuple(r.split("/", 1))):
                return self.manda(400, {"statusCode": "404", "error": "not_found", "message": "Object not found"})
            LINKS[r] = uuid.uuid4().hex
            return self.manda(200, {"signedURL": f"/object/sign/{r}?token={LINKS[r]}"})
        if r.startswith("list/"):
            l = self.sql("select name from storage.objects where bucket_id = %s and name like %s", (r[5:], json.loads(corpo)["prefix"] + "/%"))
            return self.manda(200, [{"name": n.split("/", 1)[1], "id": n} for n, in l])
        balde, _, nome = r.partition("/")
        if self.command == "DELETE":
            fora = [n for n in json.loads(corpo)["prefixes"] if self.sql("delete from storage.objects where bucket_id = %s and name = %s", (balde, n))]
            [ARQUIVOS.pop(f"{balde}/{n}", None) for n in fora]
            return self.manda(200, [{"name": n} for n in fora])
        msg = message_from_bytes(b"Content-Type: " + self.headers["Content-Type"].encode() + b"\r\n\r\n" + corpo)
        dado = next(p.get_payload(decode=True) for p in msg.get_payload() if p.get_filename())
        self.sql("insert into storage.objects (bucket_id, name) values (%s, %s)", (balde, nome))
        ARQUIVOS[r] = dado
        return self.manda(200, {"Key": r, "Id": str(uuid.uuid4())})

    def tudo(self):
        u = urlsplit(self.path)
        corpo = self.rfile.read(int(self.headers.get("Content-Length") or 0))
        try:
            if u.path == "/js/config.js":
                return self.manda(200, b"window.CT_CONFIG = { url: location.origin, chavePublica: 'teste' };", "text/javascript")
            if u.path == "/teste/admin":  # equivale ao comando que o dono roda no painel do Supabase
                with psycopg.connect(URI, autocommit=True) as c:
                    c.execute("update public.perfis set admin = true, situacao = 'ok' where id = %s", (SENHAS[parse_qsl(u.query)[0][1]][0],))
                return self.manda(200, {})
            if u.path == "/teste/confirmar":  # liga ou desliga a confirmação de e-mail
                CONFIRMAR["ligado"] = u.query == "sim"
                return self.manda(200, {})
            for p, f in (("/rest/v1/rpc/", self.rest), ("/auth/v1/", self.auth), ("/storage/v1/object/", self.arquivos)):
                if p in u.path:
                    return f(u, corpo)
            return super().do_GET() if self.command == "GET" else self.manda(404, {})
        except psycopg.Error as e:
            msg = e.diag.message_primary or str(e)
            print("banco:", e.sqlstate, msg, flush=True)
            return self.manda(400, {"code": e.sqlstate, "message": msg, "statusCode": "403"})

    do_GET = do_POST = do_PUT = do_DELETE = tudo


print("pronto em http://127.0.0.1:8791/", flush=True)
ThreadingHTTPServer(("127.0.0.1", 8791), H).serve_forever()
