/* Endereço do banco de dados (Supabase). Enquanto estiver vazio, o aplicativo abre a demonstração.
   Esta chave é pública de propósito: quem protege os dados são as regras do banco.
   NUNCA coloque aqui a chave "secret" / "service_role" nem a senha do banco. */
window.CT_CONFIG = {
  url: 'https://gmpsalmkkhsiapoejiax.supabase.co',
  chavePublica: 'sb_publishable_C041lOyAP4IZzvHe3u6JAQ_x3gLuFQ0',
  /* código no celular para administradores: desligado durante os testes. Para religar, veja POR-NO-AR.md */
  codigoAdmin: false
};
