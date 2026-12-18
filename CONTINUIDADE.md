# Retomar o TatuFit em outro chat

**Retomada de 18/12/2026, decisões de LGPD** — Lucas respondeu às nove pendências do [LGPD.md](docs/LGPD.md#pendências-que-dependem-de-lucas). O Claude Code implementou e **enviou ao GitHub** (até `d16daf1`, publicado na Vercel e no Render): política pública em `/privacidade` com o e-mail de contato de Lucas, "Baixar meus dados", alteração de nome, e-mail e senha, senha nova com 12 caracteres, "Sair" em todos os aparelhos, só maiores de 18 anos (cadastro e quiz) e consentimento com Atlas (São Paulo), Render, Vercel e transferência para fora do Brasil. Contas antigas veem a tela de termos novos ao entrar. Prazo de guarda: tudo fica até a exclusão da conta. **Lucas não quer que os registros de IA sejam apagados**: a opção A (`2b7729a`) foi desfeita em `d16daf1`, mas antes apagou 6 sugestões confirmadas em produção, sem cópia de segurança ([registro de incidentes](docs/LGPD.md#registro-de-incidentes)). Nunca publique limpeza de dados sem a confirmação dele. **Em aberto:** (9) voltar o repositório a privado, que Lucas aprovou mas não foi feito, porque pode afetar o deploy. O Render fica em Oregon (EUA), conferido no painel. Nenhuma RN numerada mudou. Mudaram a idade do quiz (14 → 18) e o mínimo da senha (8 → 12). Ver [regras](docs/REGRAS.md#conta-sessão-e-privacidade) e [validação](docs/VALIDACAO.md).

**Retomada de 18/12/2026, segurança e LGPD** — A pedido de Lucas ("preciso da skill de lgpd, e deixar o site muito seguro"), o Claude Code reforçou a API e a Vercel sem mudar regras de negócio (commits `b443b5c` e `07ba057`): CSP e cabeçalhos de segurança, API sem cache, recusa de pedidos de outro site, bloqueio de 15 min por e-mail após 8 senhas erradas, teto de 10 MB e de 600 pedidos/min. Também corrigiu o cookie de conta excluída, que ainda gravava dados órfãos em outro aparelho. O [docs/LGPD.md](docs/LGPD.md) traz o inventário de dados, os operadores, os direitos do titular, os riscos e **nove pendências que dependem de Lucas** (exportar dados, alterar nome/e-mail/senha, política de privacidade, texto do consentimento com Atlas/Render/Vercel, idade mínima, prazo de guarda, senha mais forte, revogação de sessão e repositório público). A skill `.claude/skills/lgpd` fica só neste computador. Nenhuma RN numerada mudou. Builds e testes passaram ([VALIDACAO](docs/VALIDACAO.md)). Enviado ao GitHub com autorização de Lucas em 18/12/2026 (até `faa15a7`). A Vercel já publicou os cabeçalhos novos. As proteções da API só chegam ao site quando o Render voltar a publicar (item 4).

**Retomada de 18/12/2026** — O quiz agora oferece cinco objetivos, perfil de treino, déficit gradual ou moderado, data final opcional no calendário e quatro estratégias de distribuição. Só o plano confirmado e a meta de perda opcional chegam ao banco. Os cálculos usam dias corridos. Metas anteriores com número de semanas continuam válidas. A pergunta de prazo e a de distribuição conferem as quatro estratégias e explicam cada bloqueio ([conferência das respostas](docs/REGRAS.md#conferência-das-respostas)). Codex implementou essa parte nos commits `40affa8` e `f889e06`, e Claude Code a documentou e testou no navegador. A versão local foi compilada e testada. Nenhuma RN numerada mudou nesta etapa. Ver [cálculos e limitações](docs/REGRAS.md#quiz-de-metas), [contrato](docs/API.md#meta-de-peso) e [validação](docs/VALIDACAO.md). Revisar as estimativas com nutricionista antes de uso comercial. Claude também trabalha no repositório. Conferir o estado local e remoto antes de editar ou enviar os commits.

**Etapa anterior** — Fibras e metas integradas. A RN06 agora cobre as fibras e a ausência de dados. O Atlas recebeu as fibras do catálogo com cobertura integral dos itens existentes. Para planos antigos, refaça o quiz em Metas ou edite e salve os novos campos. O histórico mantém as metas vigentes de cada data. Consulte [regras do cálculo](docs/REGRAS.md#quiz-de-metas), [migração](REFERENCIA.md#atualização-das-fibras) e [testes](docs/VALIDACAO.md).

**GitHub** — O conector confirmou acesso a `rezZao/tatufit` na branch `main`. Em 18/12 o repositório aparecia como público, apesar da opção inicial por privado. Há autoria com e-mail no histórico remoto. Não alterar a visibilidade, reescrever o histórico ou enviar commits sem pedido de Lucas. A entrega de fibras foi enviada até `3acd1b3`. O planejamento de peso, a data da meta e a conferência das estratégias foram enviados até `cd5e357` com autorização de Lucas em 18/12/2026. Segurança e LGPD enviadas até `faa15a7`, também com autorização dele, no mesmo dia.

**Atualizado em 18/12/2026. O banco passou a ser o MongoDB Atlas, já testado no cluster de Lucas. GroqCloud é a única IA. Há um único iniciador, Iniciar-TatuFit.cmd: cole a chave da Groq para ativar a IA ou pressione Enter com o campo vazio para iniciar sem IA. Ele exige a variável Mongo__ConexaoUrl, que já está gravada no usuário do Windows deste computador. O Node.js 26 foi instalado.**

**Ponto de retomada:**
1. ~~Atlas M0, usuário, IP liberado, `Mongo__ConexaoUrl` e Node.js~~ — feito por Lucas.
2. ~~Build e testes com o Atlas~~ — feito: Node 10/10, C# 11 + 30 de integração ([VALIDACAO](docs/VALIDACAO.md#mongodb-etapa-4)). Um ajuste de precisão no início da sessão de treino.
3. ~~Importação dos dados reais~~ — feita em 17/12/2026 (1 conta, 91 alimentos, 1 plano, 1 refeição, 2 treinos, 1 ficha, 1 sugestão, 1 uso de IA, 1 chave de login). O `dieta.db` continua em `%LOCALAPPDATA%\DoceControle\dieta` como backup. Não rode a importação de novo: ela recusa um banco com contas.
   Lucas abriu o site com a própria conta e confirmou que os dados aparecem corretamente.
4. **Próximo: publicação.** Lucas pediu que o primeiro passo seja **criar um repositório no GitHub**, e escolheu repositório **privado**. Feito em 17/12/2026: repositório privado `https://github.com/rezZao/tatufit.git` como `origin`, branch `main` enviada e rastreando `origin/main`. Push só com pedido de Lucas. Render: a conta de Lucas já tinha um serviço `docecontrole-api` (fora do plano gratuito); o Blueprint foi associado a ele, passou para o plano Free, e Lucas cadastrou `Mongo__ConexaoUrl` e `GROQ_API_KEY` no painel. Em 18/12/2026 (UTC) `https://docecontrole-api.onrender.com/saude` respondeu "ok" e `/api/conta` respondeu 401. Vercel: projeto com raiz `frontend` publicado em `https://tatufit.vercel.app`; páginas e repasse `/api` funcionam. **Problema aberto no Render:** o serviço já está ligado a `rezZao/tatufit` e monta o commit novo, mas a API nova encerra ao abrir com `TimeoutException` ao conectar no Atlas (deploy do `313e743` falhou). Causa provável: falta `0.0.0.0/0` em Network Access no Atlas. Enquanto isso, o Render mantém no ar a versão antiga (anterior ao commit `a063131`), que não envia `treinos` em `/api/dia`; por isso o site da Vercel mostra o aviso de erro depois do login. **Próximo na publicação:** Lucas libera `0.0.0.0/0` no Atlas, faz Manual Deploy → Deploy latest commit e confere nos Logs `Banco: MongoDB (tatufit)`. Se continuar, conferir o valor de `Mongo__ConexaoUrl` no Render.
5. **Registro de refeição com IA** — a IA estima alimentos fora do catálogo e uma nova descrição acrescenta itens ([REGRAS](docs/REGRAS.md#refeições-alimentos-e-ia)). Enviado ao GitHub com autorização de Lucas em 18/12/2026 (commit `8bcb4a0`). Falta testar a GroqCloud real e os botões "Conferir valores" e "Escolher da base" no navegador.
5. **Bike indoor (spinning)** — atividade nova com METs do Compêndio 2024 ([REGRAS](docs/REGRAS.md#energia-dos-alimentos-e-treinos)); enviado ao GitHub com autorização de Lucas (commit `ac85046`). O build local foi atualizado na entrega das fibras.
6. **Quiz de metas e celular** — feito em 17/12/2026, com uma segunda rodada de limpeza visual no celular (cartão de calorias, refeições, atividades e formulário de Metas). Enviado ao GitHub com autorização de Lucas (até o commit `585cd20`); a Vercel publicou as páginas novas em `tatufit.vercel.app`. Decisões e fórmulas em [REGRAS → Quiz de metas](docs/REGRAS.md#quiz-de-metas); validação em [VALIDACAO → Quiz de metas e celular](docs/VALIDACAO.md#quiz-de-metas-e-celular). **Pendente com Lucas:** confirmar a proteína por kg (1,6 para perder ou ganhar, 1,2 para manter), escolhida pelo agente.
7. **Vídeos dos exercícios** — 273 dos 304 exercícios com vídeo específico, feito em 18/12/2026 ([detalhes](#vídeos-dos-exercícios)). Enviado ao GitHub com autorização de Lucas em 18/12/2026 (commit `35a12f2`). No site publicado, os vídeos dependem da API do Render, que ainda não consegue publicar versões novas (ver o problema aberto no item 4).
8. **Planejamento de peso e conferência do quiz** — commits do Codex de `e88b160` a `f889e06`, mais a documentação do Claude Code de 18/12/2026. Compilado e testado localmente ([VALIDACAO](docs/VALIDACAO.md)). Enviado ao GitHub com autorização de Lucas em 18/12/2026 (até o commit `cd5e357`). A Vercel publica o quiz novo, mas salvar a meta de peso no site depende da API nova no Render, que aceita `fim` (ver o item 4).

9. **Segurança e LGPD** — feito em 18/12/2026 pelo Claude Code, compilado e testado localmente. Enviado ao GitHub com autorização de Lucas (até `faa15a7`). A Vercel publicou os cabeçalhos e a CSP, e a página de entrada abriu sem violação. Lucas decidiu as pendências no mesmo dia (item 10). Quando o Render publicar a API nova, conferir login, `Cache-Control: no-store` em `/api` através da Vercel e o console das telas internas.
10. **Decisões de LGPD** — feito em 18/12/2026 pelo Claude Code (commits `6f0166f`, `e18a274` e `d16daf1`, que desfez o prazo de guarda do `2b7729a`), compilado e testado localmente. Enviado ao GitHub com autorização de Lucas. A Vercel publicou o site e o Render voltou a publicar a API (rotas novas respondem 401 sem login). Próximos passos: Lucas entra no site publicado e confere a tela de termos novos, "Baixar meus dados" e as refeições com IA; e decide quando tornar o repositório privado. O painel do Render, aberto por Lucas, mostrou a região Oregon e a versão `17e2030` no ar (a limpeza do `2b7729a` ficou no ar das 13h59 às 14h13). Às 15h30 de 18/12/2026, Lucas não conseguiu entrar pelo celular: a API respondia `503` com `x-render-routing: hibernate-wake-error`, porque o Render gratuito não conseguia religar o serviço adormecido. A página status.render.com tinha um incidente aberto desde 14h31 ("Free services not spinning up"). O Atlas respondia normalmente, e o código não foi alterado. Às 15h42 o incidente continuava aberto (afeta Oregon, Web Services Free Tier). As respostas alternavam entre esse `503` e `429` do Cloudflare do Render (`Cf-Mitigated: challenge`), inclusive nos pedidos repassados pela Vercel, então nenhum aparelho conseguia entrar. Se o problema voltar, confira primeiro esses cabeçalhos e a página de status. Planos pagos do Render não dormem e não entram nesse incidente. **Causa de a API estar no gratuito:** o `docecontrole-api` rodava pago (0.5c-512mb, US$ 0,0094/h, cerca de US$ 7/mês) até a noite de 17/12. O Blueprint `tatufit` do Render aplica o `render.yaml`, que tem `plan: free` desde `48d41d0`, e na sincronização daquela noite passou o serviço para o gratuito. A fatura de dezembro mostra 408 h pagas e 18 h gratuitas. Lucas autorizou voltar ao pago ("mudar tatufit para pago"). O Claude Code trocou o plano no painel para 0.5c-512mb (US$ 7/mês), com deploy concluído às 16h14 de 18/12/2026, e o `render.yaml` para `plan: 0.5c-512mb`. Não volte para `free` sem pedido de Lucas. O outro serviço do workspace, `escala-gol-api` (repositório `rezZao/tatu`), é gratuito e não tem relação com o TatuFit. O Blueprint antigo `DoceControle` está com a sincronização falhando há um mês.

**Trabalho em conjunto:** Lucas alterna entre Codex e Claude Code nesta mesma pasta. Ao terminar qualquer tarefa, atualize este arquivo e o [histórico](docs/HISTORICO.md) antes de encerrar. Ao começar, confira `git status` e `git log`, porque o outro agente pode ter deixado commits ou alterações.

Esta pasta é o projeto de trabalho. É um repositório Git local independente na branch `main`, iniciado a partir da cópia de referência do commit `ae7b53c`. A cópia original em Downloads fica preservada. Os commits locais não foram enviados a um servidor. Não é preciso importar o projeto de novo.

## Como retomar em um minuto

1. Abra no novo chat a pasta que contém este arquivo e `DoceControle.slnx`. Neste computador, ela fica em `C:\Users\Lucas\Documents\Codex\2026-12-17\new-chat\outputs\DoceControle`.
2. Cole o texto abaixo e acrescente seu pedido. Se o chat não tiver acesso à pasta local, envie uma cópia atualizada dos arquivos versionados junto com a documentação.
3. No repositório original, confira `git status --short --branch` e `git log -10 --oneline` antes de editar. Preserve mudanças locais ainda não registradas. O arquivo TatuFit.zip contém o código e os documentos da última entrega do TatuFit, sem a pasta `.git`. O histórico completo e o trabalho mais recente ficam no repositório local.

> Estou continuando o TatuFit, meu site de alimentação e treinos para uso pessoal e entre amigos. O antigo DoceControle é a origem técnica. Leia CONTINUIDADE.md, README.md, REFERENCIA.md e os documentos de docs/. Confira o estado do Git. Resuma o ponto atual, as decisões já tomadas e o que ainda depende de mim. Siga apenas a etapa que eu autorizar e mantenha a documentação atualizada.

## O que está pronto

- Site de alimentação geral com cadastro, login por cookie, consentimentos, metas por vigência, refeições, treinos, histórico e relatório.
- Metas pessoais manuais, sugeridas por um quiz (Mifflin-St Jeor) ou preenchidas com auxílio de foto/PDF de plano alimentar. A IA exige configuração e consentimento. O usuário revisa antes de salvar.
- Remoção da glicemia e dos lembretes de insulina, com registro da mudança de RN08 e RN15.
- Meta manual em kcal ou limite diário de carboidratos. Proteína opcional e fixa. Sem acompanhamento de tempo sem comer. Refeições e treinos independem da existência de um plano.
- Cálculo de kcal de alimentos, refeições e dia. Registro, edição e exclusão de atividades, com estimativa por MET ou kcal ativas informadas. Percentual de 0 a 100 por plano. Sem escolha, não há acréscimo.
- Banco MongoDB Atlas via `MongoDB.Driver`, com IDs inteiros preservados, hora local sem fuso, cota atômica, sessão de treino com versão, chaves de login no banco e importador único do SQLite anterior. Detalhes em [REFERENCIA → Persistência](REFERENCIA.md#persistência-e-compatibilidade).
- Marca TatuFit escolhida por Lucas. Entrada ilustrada, painel em duas colunas no desktop, menu inferior no celular e atalho de conta no avatar. A raiz e a solução mantêm o nome técnico DoceControle. A versão anterior pode ser consultada no commit `36b1c6f`.
- Build do backend e do frontend, testes locais com IA simulada e verificação no navegador. Consulte [VALIDACAO.md](docs/VALIDACAO.md) para saber o que foi testado e quais lacunas permanecem.

- Em Treinos, fichas reutilizáveis com [304 movimentos e 608 imagens](docs/EXERCICIOS.md), 273 vídeos diretos e 31 buscas no YouTube, séries, repetições, carga e retomada. Finalizar gera um registro de musculação. Avisos sem faixa lateral.
- IA via GroqCloud. Consulte o [guia de ativação](README.md#ativar-a-groqcloud). O consentimento específico é obrigatório. O navegador converte até três páginas do PDF antes do envio. Os testes automatizados usam respostas simuladas. Veja o registro de validação para os limites da conferência.

## Decisões de Lucas

| Tema | Decisão válida |
|---|---|
| Escopo | Dieta geral, calorias, treinos vinculados à dieta e troca do banco. Sem quinta etapa nem funcionalidades extras por iniciativa própria. |
| Qualidade de vida | Melhorias pequenas de clareza, acessibilidade, navegação e prevenção de erros estão autorizadas quando necessárias. Registrar o motivo e validar. |
| Meta calórica | Oferecer tanto entrada manual quanto cálculo automático com dados do usuário. |
| Carboidratos | Limite opcional quando as calorias estiverem disponíveis. Manter o acompanhamento dos macronutrientes. |
| Treinos | O ajuste é direto e depende dos treinos realizados, da duração, da intensidade e do gasto. Editar ou excluir deve recalcular o dia. |
| Proteína | A meta permanece sob controle do usuário. O treino não a altera. |
| Banco | MongoDB Atlas gratuito (M0), decidido em 17/12/2026. Migrar todos os registros do SQLite atual e guardar o arquivo SQLite como backup. Conexão apenas por variável de ambiente. |
| Publicação | API no Render e páginas na Vercel, depois da troca do banco. Lucas cria as contas e informa as chaves só nos painéis. |
| Repositório | GitHub inicialmente privado, observado como público em 18/12/2026. Os commits levam o e-mail pessoal de Lucas como autor, revisar essa exposição com Lucas. O histórico foi conferido em 17/12/2026: sem segredos, bancos ou arquivos acima de 0,5 MB. |
| Biblioteca e IA | Fichas com ilustrações e vídeos externos. Apenas GroqCloud na nuvem, sem modelo local ou provedor alternativo. Nenhuma chave pelo chat. |
| Identidade | TatuFit, com tatu como símbolo. Produto de uso pessoal e entre amigos, com eventual comercialização futura. Código, rotas e textos em português, identificadores C# sem acento. |

## Próximas etapas e decisões pendentes

### 2 · Complemento de calorias

O quiz preenche o formulário em Metas. A entrada manual, o plano por data e a porcentagem dos treinos registrados continuam disponíveis. Os detalhes das sugestões estão em [REGRAS](docs/REGRAS.md#quiz-de-metas).

### 3 · Treinos implementados

Lucas escolheu controlar quanto do gasto entra na meta. O formulário admite porcentagens inteiras e deixa o campo vazio até haver escolha. Os exemplos de 50% e 100% são testes. Conferir [regras e fontes](docs/REGRAS.md) e [testes](docs/VALIDACAO.md). Não há alteração automática da meta de proteína.

A publicação para amigos, a disponibilidade comercial da marca e a validação profissional das estimativas ainda não foram realizadas. Não divulgar o endereço de localhost como acesso remoto.

### 4 · MongoDB (programado, falta validar)

Implementado com `MongoDB.Driver`, sem transações, para funcionar no M0. O EF Core saiu. O `Microsoft.Data.Sqlite` ficou só para o importador. Coleções, IDs, datas e operações atômicas estão descritos no [REFERENCIA](REFERENCIA.md#persistência-e-compatibilidade). Docker e `render.yaml` não usam mais disco persistente e pedem `Mongo__ConexaoUrl`.

Escolhas técnicas desta etapa, sem efeito funcional: IDs inteiros com contador para não mudar a API nem o frontend; fichas, sessões e execuções continuam como texto JSON dentro do documento; as chaves de login foram para a coleção `chavesSessao`.

Ajustes de prevenção de erros: a cota reserva o uso antes da chamada e o devolve em caso de falha; uma refeição só aceita alimentos da base ou do próprio usuário (antes aceitava o ID de alimento de outra conta); a confirmação de sugestão e a finalização da sessão de treino ficaram atômicas.

Testes executados no Atlas real em 17/12/2026, todos aprovados. Dados reais importados e conferidos por Lucas no mesmo dia. `npm ci` recusa o `package-lock.json` com o npm 11.21 (dependências opcionais `@emnapi` em beta); o build funciona com as dependências instaladas. A proteção adicional das chaves de sessão segue como ponto a avaliar antes de abrir o site a mais pessoas.

### 5 · Publicação

MongoDB validado. O repositório já foi criado no GitHub e o Render e a Vercel se conectam a ele. Render para a API (`render.yaml`, variáveis `Mongo__ConexaoUrl` e `GROQ_API_KEY` no painel) e Vercel para o frontend (`frontend` como raiz, conferir `frontend/vercel.json`). Lucas cria as contas. A chave da Groq no Render deixa a IA ligada para todos os usuários, respeitando consentimento e cota.

## Fluxo combinado

- Planejar antes de programar e aguardar aprovação da etapa. Perguntar quando faltar uma decisão funcional. Não iniciar etapas seguintes automaticamente.
- Trabalhar em commits pequenos. Não incluir senhas, chaves, strings de conexão, dados reais ou artefatos de build. Configurar segredos via ambiente. Não publicar nem fazer push sem pedido.
- Preservar cookie, consentimentos, limite diário de IA, aviso de orientação e referências das regras do TCC.
- Executar `dotnet build` e `npm --prefix frontend run build` sem erro. Executar os testes da etapa. Resumir mudanças, RNs afetadas e pendências.
- Atualizar este arquivo, o [histórico](docs/HISTORICO.md) e o [roteiro de validação](docs/VALIDACAO.md). Manter [README](README.md), [mapa técnico](REFERENCIA.md), [API](docs/API.md) e [regras](docs/REGRAS.md) alinhados ao código.

O histórico do Git recupera as mudanças do código. Estes documentos preservam o motivo das decisões, inclusive quando a conversa anterior não estiver disponível.

## Vídeos dos exercícios

- Em 18/12/2026, a pedido de Lucas ("tentar anexar o maximo possível de vídeos aos exercicios"), 273 dos 304 exercícios passaram a ter vídeo específico (antes eram 16). Os IDs estão em `backend/DoceControle.Api/Dominio/CatalogoExercicios.cs`; `testes/etapa1.test.mjs` espera 273.
- Cada ID novo foi conferido pelo oEmbed do YouTube (existe e aceita incorporação) e pelo título. A lista com título e canal, inclusive os IDs recusados, está em [docs/videos-verificados.txt](docs/videos-verificados.txt). Nenhum vídeo foi revisado por um profissional.
- Os 31 sem vídeo ficaram com a busca no YouTube porque não apareceu um vídeo em português do mesmo movimento que aceitasse incorporação: subida no banco com barra, terra com elástico, avanço com kettlebell, agachamento landmine, elevação de tibial (máquina e parede), supino no chão (barra e halteres), supino com halteres unidos, flexão com palmas, flexão com amplitude extra, remada deitada no banco, remada invertida com pés elevados, anjo invertido, rotação interna com elástico, abertura com elástico, desenvolvimento com kettlebell, elevação em T e em W de bruços, deslizamento na parede, rosca em suspensão, flexão esfinge, ponte com barra, ponte com marcha, pull-through na polia, terra sumô com kettlebell, prancha com salto, torção de toalha, salto agrupado, arremesso de bola ao chão e push press com barra.
- Para trocar ou acrescentar um vídeo: buscar no YouTube, conferir `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=ID&format=json` (200 = pode incorporar), pôr o ID como último argumento do exercício no catálogo e ajustar a contagem no teste e nos documentos.
