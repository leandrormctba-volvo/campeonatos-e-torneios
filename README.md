# Campeonatos e Torneios

Inscrições, sorteios, chaves e rankings de campeonatos e torneios, para celular e computador.

**Abrir:** https://campeonatosetorneios.com.br/

> **Versão em teste**, ligada ao banco de dados. Ainda não cadastre atestados nem dados de outras pessoas.

**Demonstração, com pessoas fictícias:** https://campeonatosetorneios.com.br/?demo

**O que falta para divulgar:** veja [Pôr no ar](POR-NO-AR.md).

## Roteiro para conferir (na demonstração)
1. Toque em **Ver como associado**: responda o convite, adicione um dependente, inscreva uma dupla no truco e copie o link de convite.
2. Em Perfil, toque em **Sair** e depois em **Ver como administrador**.
3. Abra o Campeonato de Futebol 7 livre, encerre as inscrições, escolha os grupos e faça o sorteio.
4. Em Jogos, toque em uma partida e lance gols e cartões.
5. No Torneio de Truco, veja o ranking e as etapas.

## Pontos por jogo
- Futebol e futsal: vitória 3, empate 1.
- Vôlei: vitória 3; se o jogo for ao set decisivo (3 a 2 ou 2 a 1), vencedor 2 e perdedor 1.
- Basquete: vitória 3, derrota 0.
- Truco e poker: ranking pela colocação (22, 20, 18, 16, 14, 14…).

A organização pode mudar os pontos por jogo antes de cada sorteio.

## Suspensão por cartões
No futebol e no futsal, 2 amarelos acumulados ou 1 vermelho deixam o atleta fora do próximo jogo da equipe. O aviso aparece na equipe, em Destaques e na hora de lançar o jogo. O número fica em `AMARELOS`, em `js/regras.js`.

## Simulação, relatórios e súmulas (administração)
- **Jogos por grupo**: depois do sorteio, cada grupo mostra a classificação e, ao lado, os jogos numerados. A organização toca no jogo para lançar o placar.
- **Simular sorteio**, em Gerenciar: faz o torneio inteiro numa cópia que some ao sair. Faltando inscritos, usa nomes inventados.
- **Relatórios**, em Gerenciar: inscritos, atestados e resultados, em PDF ou planilha. O de atestados também sai de todas as Olimpíadas (na tela inicial delas) e de todos os cadastrados (em Atestado médico).
- **Atestado médico**, no menu: quando a pessoa envia o arquivo, o próprio aparelho lê a data, se o texto diz que está apto e se o nome confere. Vale 1 ano a partir da data. Um administrador confirma. A leitura fica em `js/atestado.js` e usa o Tesseract.js e o PDF.js (licença Apache 2.0), guardados em `js/leitor/`. O texto lido não é salvo nem enviado.
- **Súmulas**: uma por jogo, para futebol, futebol 7, futsal, vôlei e basquete. Antes do jogo sai em branco; depois, com placar, gols e cartões. Os campos seguem o que as súmulas oficiais costumam ter, mas não são o formulário das confederações. Truco e poker não têm súmula.

## Duas áreas
Depois do login, a pessoa escolhe entre **Campeonatos e Torneios Anuais** e **Olimpíadas Empresariais**. O login é o mesmo, e dá para trocar de área no topo da tela.

### Olimpíadas Empresariais
- São 14 modalidades. A administração abre uma delas e toca em **Iniciar torneio**; o formato é escolhido depois de encerrar as inscrições.
- Quem se inscreve informa o país ou a equipe. O site numera sozinho: Brasil 1, Brasil 2, Brasil 3. O limite por país é definido em cada torneio.
- No sorteio e na simulação, inscrições do mesmo país caem em grupos diferentes. Só se repetem quando há mais inscrições do que grupos, e o site avisa antes.
- Atletismo, natação, corrida e bike usam a **ordem de chegada**: a organização toca em quem chegou e encerra a prova.
- O **Quadro** soma medalhas e pontos por país, no geral e por modalidade, só com torneios terminados. A tabela de pontos fica em **Gerenciar > Pontos por colocação**.
- **Simular quadro** (administração) preenche o quadro com resultados inventados, só na memória.
- A marca fica sempre em fundo branco, sem nada atrás nem por cima; ela e os ícones de esporte (`ESPORTE`) ficam em `js/telas.js`.
- Para mudar ou acrescentar modalidades: `OLIMPIADAS`, em `js/regras.js`, e a lista aceita no banco (`supabase/migrations/0005_olimpiadas.sql`).

## Perfis e contas
Em **Associados > Editar**, a administração escolhe entre Associado, Administrador, ou Administrador e associado, e também bloqueia ou exclui a pessoa. O associado exclui a própria conta no Perfil. O código do celular para administradores está desligado durante os testes: veja [Pôr no ar](POR-NO-AR.md).

## Arquivos
- `js/regras.js`: sorteio, grupos, chaves, classificação e pontuação
- `js/dados.js`: dados de exemplo da demonstração
- `js/banco.js` e `js/config.js`: ligação com o banco de dados real
- `supabase/`: banco de dados, regras de acesso e testes
- `js/telas.js`, `js/admin.js`, `js/app.js`: telas e navegação
- `js/simulacao.js`: cópia do torneio para simular
- `js/pdf.js` e `js/relatorios.js`: PDFs, planilhas e súmulas, gerados no próprio aparelho
- `testes.html`: confere as regras em milhares de formatos simulados

## Ao publicar
Aumente o número da versão em dois lugares: `?v=` em todos os arquivos do `index.html` e `ct-app-` em `sw.js`. Sem isso, o navegador pode misturar arquivos novos e antigos por alguns minutos.
