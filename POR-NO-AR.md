# Pôr o aplicativo no ar

**Feito em 19/12/2026:** projeto `campeonatos-e-torneios` criado no Supabase (São Paulo, plano gratuito), banco instalado, login ajustado e aplicativo ligado (passos 1 a 4), e a primeira conta de administrador criada (passo 5). Falta a lista do fim.

**Feito em 20/12/2026:** o aplicativo passou a abrir em https://campeonatosetorneios.com.br, com conexão segura. O link antigo do GitHub leva para o novo. O domínio vale até 19/12/2027 e precisa ser renovado no Registro.br.

O projeto está em uma conta pessoal, só para testes. Antes de usar com associados, passe para uma conta da organização.

## Antes de começar

O aplicativo vai guardar nome, nascimento, matrícula e **atestado médico**, que é dado de saúde. Combine com a organização:

- de quem será a conta (o ideal é um e-mail da organização, não o pessoal de alguém);
- quem será administrador, porque administradores abrem os atestados;
- por quanto tempo os atestados ficam guardados.

Não cadastre pessoas reais antes disso.

## Passo 1: criar o projeto

1. Abra https://supabase.com e crie a conta.
2. Clique em **New project**. Nome: `campeonatos-e-torneios`. Região: **South America (São Paulo)**.
3. Crie a senha do banco e guarde em lugar seguro. Ela **não** vai para o chat, o GitHub nem o site.

## Passo 2: instalar o banco

1. No menu da esquerda, abra **SQL Editor**.
2. Abra o arquivo no GitHub, toque no botão de copiar e cole no editor:
   https://github.com/leandrormctba-volvo/campeonatos-e-torneios/blob/main/supabase/migrations/0001_base.sql
3. Clique em **Run**, uma vez só. Deve aparecer *Success. No rows returned*.

## Passo 3: ajustar o login

Em **Authentication**:

1. **URL Configuration**: em *Site URL* e também em *Redirect URLs*, coloque `https://campeonatosetorneios.com.br/`
2. **Sign In / Providers**, opção **Email**: deixe **Confirm email** ligado e a senha mínima em **8**. Sem a confirmação, alguém poderia usar o e-mail de outra pessoa.

## Passo 4: mandar dois dados para o Claude

Em **Project Settings**, copie e cole no chat:

- o endereço do projeto (**Project URL**, parecido com `https://abcdefgh.supabase.co`);
- a chave **publishable** (começa com `sb_publishable_`).

Esses dois são públicos. A chave **secret** e a senha do banco **nunca** saem do Supabase.

O Claude coloca os dois em `js/config.js` e publica. A partir daí o endereço do site abre a versão real. A demonstração continua em `https://campeonatosetorneios.com.br/?demo`.

## Passo 5: virar administrador

1. Crie o seu cadastro pelo próprio aplicativo e confirme o e-mail.
2. No **SQL Editor**, rode o comando abaixo com o seu e-mail:

```sql
update public.perfis set admin = true
where id = (select id from auth.users where email = 'seu-email@exemplo.com');
```

Depois do primeiro, os outros administradores são escolhidos no próprio aplicativo, em **Associados > Editar**.

## Perfis

| Perfil | O que faz |
|---|---|
| Associado | Faz inscrições, joga e vê só os próprios dados |
| Administrador | Cria torneios, lança resultados e vê os dados de todos |
| Administrador e associado | As duas coisas; troca de um para o outro no topo da tela |

Para bloquear ou excluir um administrador, mude antes o perfil para Associado. Ninguém tira o próprio acesso.

## Código no celular

**Está desligado durante os testes.** Administradores entram só com e-mail e senha. Antes de cadastrar pessoas de verdade, religue:

1. Siga as instruções de `supabase/migrations/0006_codigo_desligado.sql` no SQL Editor.
2. Mude `codigoAdmin` para `true` em `js/config.js` e publique.

Ligado, cada administrador digita a senha e um código do Microsoft Authenticator ou do Google Authenticator. Quem exige é o banco: sem o código, a conta não tem poder de administrador.

**Celular perdido:** o dono do projeto abre o Supabase, em **SQL Editor**, e roda o comando abaixo com o e-mail da pessoa. No próximo acesso, ela configura o celular novo.

```sql
delete from auth.mfa_factors
where user_id = (select id from auth.users where email = 'email-da-pessoa@exemplo.com');
```

## Aprovação de cadastros

Cada cadastro novo fica **em análise** até um administrador aprovar, no **Painel** ou em **Associados**. Antes disso, a pessoa não vê campeonatos nem nomes de ninguém. Em **Associados** dá para bloquear e liberar depois. A regra está em `supabase/migrations/0002_aprovacao.sql`, instalada no banco depois do `0001`. A `0003_excluir_etapa.sql` permite excluir uma etapa. A `0004_seguranca_e_perfis.sql` traz o código no celular, os perfis, o registro de quem abre atestados e a exclusão de contas. A `0005_olimpiadas.sql` traz as modalidades das Olimpíadas Empresariais, os países numerados e a ordem de chegada.

Ainda não há aviso por e-mail: quem foi aprovado descobre ao abrir o aplicativo.

## Antes de divulgar para os associados

- [x] **Serviço de envio de e-mail.** Em 20/12/2026 o envio pelo Brevo foi ligado no Supabase (**Authentication > Emails > SMTP Settings**), com os textos de `supabase/emails/`. A troca de senha foi testada e funcionou.
- [ ] **Cadastro de outra pessoa**: confirmar o e-mail e aprovar no Painel.
- [ ] **Conta da organização.** Passar o banco, o domínio e o Brevo, que hoje estão em conta pessoal.
- [ ] **Plano do Supabase.** O gratuito serve para testar e pausa quando fica sem uso. Veja os valores no site deles.
- [ ] **Aviso de privacidade** aprovado pela organização.
- [ ] **Código no celular** dos administradores religado.
- [ ] **Nome das Olimpíadas**: a lei reserva a palavra "olimpíadas" ao Comitê Olímpico; confirme com o jurídico.
- [ ] **Teste com 4 ou 5 pessoas**, cada uma no seu celular.
- [ ] **Aplicativo nas lojas** (Google Play e App Store): vem depois da versão real testada.

## O que o banco garante

Foi testado num banco temporário, com tentativas de burlar as regras (`supabase/testes/testar_regras.py`):

- Só administradores criam campeonatos, sorteiam e lançam resultados.
- Cada associado só inscreve a si mesmo e os próprios dependentes. Os outros precisam aceitar o convite.
- Ninguém entra em duas equipes na mesma etapa, nem passa do limite de vagas.
- O atestado só é aberto pelo dono e pelos administradores, e cada abertura por um administrador fica registrada.
- O poder de administrador pode exigir a senha e o código do celular (hoje desligado).
- Ao excluir uma conta, saem o cadastro, os dependentes e os atestados. Nos torneios já sorteados, o nome vira "Atleta removido".
- Participantes veem só o nome uns dos outros; e-mail, matrícula e nascimento ficam ocultos.
