# Histórico de entregas

## 20/12/2026 · Tirar foto ou escolher da galeria

Lucas pediu as duas opções e autorizou commit e push no GitHub. Os chats de refeição e alimento permitem tirar a foto, revisar, trocar ou remover antes de enviar a mensagem (`dcc4a9d`). O leitor de código de barras e a importação do plano usam o mesmo seletor. O plano continua aceitando PDF e cada envio exige confirmação. A câmera do navegador opera sem áudio e só na origem do TatuFit. Termos v2, cota, acesso Premium e RNs numeradas preservados. Ver [validação](VALIDACAO.md) e [privacidade](LGPD.md).

## 19/12/2026 · Vídeos dentro do treino

Lucas pediu para ver o vídeo do exercício sem abrir outra aba e aprovou o player opcional e o novo aceite. A versão 2 da política explica a conexão do navegador ao YouTube. A CSP passou a permitir apenas o endereço de incorporação no modo de privacidade avançada (`1b93ead`). O botão **Ver vídeo** carrega o player no catálogo, na ficha, nas ilustrações e no treino. Fechar mantém o progresso e os campos digitados (`dd9a7e3`). Continuam disponíveis a busca externa nos 31 exercícios sem vídeo e o link alternativo dos 273 com vídeo. Nenhuma RN numerada mudou. [Validação](VALIDACAO.md) e [privacidade](LGPD.md). Lucas autorizou o envio à `main` do GitHub, incluindo a documentação `57544aa`. A validação no site publicado permanece pendente.

## 19/12/2026 · Correção de estimativas por chat

Lucas pediu foto e texto juntos e a possibilidade de corrigir um item da estimativa sem repetir os demais. Esclareceu que o chat antecede a inclusão e que cada alimento continua separado. A API aceita correções sobre a sugestão pendente e sobre um alimento avulso (`f12d5cd`). O site separa **Chat com IA** e **Banco de alimentos**, aguarda a revisão e preserva o cadastro e a gravação explícitos (`4e044e1`). Cada análise concluída segue a cota atual. Nenhuma RN numerada mudou. [Regras](REGRAS.md#refeições-alimentos-e-ia), [contratos](API.md) e [testes](VALIDACAO.md). Lucas autorizou o envio à `main` do GitHub com a documentação `1a59f72`. A validação do site publicado permanece pendente.

## 18/12/2026 · Login fora do ar pelo Render

Lucas não conseguiu entrar pelo celular. O login respondia `503` em qualquer aparelho, com `x-render-routing: hibernate-wake-error`: o Render gratuito não religava a API adormecida, durante um incidente do próprio Render ("Free services not spinning up", aberto às 14h31). O formulário de login, a API e o Atlas estavam certos. A API era paga até a noite anterior, quando o Blueprint aplicou o `plan: free` do `render.yaml`. Com a autorização de Lucas, voltou ao plano 0.5c-512mb (US$ 7/mês) às 16h14, e o `render.yaml` passou a dizer o mesmo. Logo depois, o site respondeu ao login em 1 segundo. Detalhes e como diagnosticar em [CONTINUIDADE.md](../CONTINUIDADE.md).

## 18/12/2026 · Envio e registros de IA mantidos

Lucas pediu o envio ao GitHub, e os commits até `c902b20` foram publicados na Vercel e no Render, que voltou a fazer deploy. Logo depois, ele decidiu: "não quero que os registros de IA sejam apagados, tem que continuar no banco". O Claude Code desfez a opção A em `d16daf1` e enviou a correção. Nesse intervalo, a limpeza apagou em produção as 6 sugestões de IA já confirmadas, de 17 e 18/12. As refeições ficaram intactas e marcadas como feitas com IA. O Atlas M0 não tem cópia de segurança, e o caso entrou no [registro de incidentes](LGPD.md#registro-de-incidentes). Agora tudo fica até a exclusão da conta. Nenhuma RN numerada mudou.

## 18/12/2026 · Prazo de guarda (desfeito em seguida)

Lucas escolheu a opção A para a pendência 6. A sugestão da IA passou a ser apagada quando a refeição é gravada, e a refeição continua marcada como feita com IA. O serviço `LimpezaDados` apaga, ao iniciar a API e a cada 24 horas, os contadores de uso da IA com mais de 30 dias e as sugestões confirmadas antigas. O resto fica até a exclusão da conta, e contas sem uso não são apagadas. A política e a tela de termos novos citam os prazos, ainda na versão 1, que não foi publicada. Nenhuma RN numerada mudou. Commit `2b7729a`, não enviado. Consulte [regras](REGRAS.md#conta-sessão-e-privacidade) e [testes](VALIDACAO.md).

## 18/12/2026 · Decisões de LGPD

Lucas respondeu às nove pendências do [LGPD.md](LGPD.md#pendências-que-dependem-de-lucas), e o Claude Code implementou sete. A política de privacidade ficou pública em `/privacidade`, com o e-mail de contato escolhido por Lucas. "Baixar meus dados" gera um JSON com tudo o que a conta guarda. Nome, e-mail e senha mudam na tela Conta, e e-mail e senha pedem a senha atual. Senhas novas têm pelo menos 12 caracteres. "Sair" e a troca de senha encerram o login em todos os aparelhos. O TatuFit passou a ser só para maiores de 18 anos, no cadastro e no quiz. O Atlas foi conferido em São Paulo, e o consentimento passou a citar Atlas, Render, Vercel e a passagem por servidores fora do Brasil. Contas antigas aceitam os termos novos ao entrar. Ficaram em aberto o prazo de guarda, que Lucas não entendeu e foi explicado de novo, e o repositório privado, que Lucas aprovou mas ainda não foi mudado. Nenhuma RN numerada mudou. Mudaram a idade do quiz (de 14 para 18 anos) e o mínimo da senha (de 8 para 12). Commits `6f0166f` e `e18a274`, não enviados. Consulte [regras](REGRAS.md#conta-sessão-e-privacidade) e [testes](VALIDACAO.md).

## 18/12/2026 · Segurança e LGPD

A pedido de Lucas ("preciso da skill de lgpd, e deixar o site muito seguro"), o Claude Code reforçou a API e o site sem mudar regras de negócio: cabeçalhos de segurança e CSP na API e na Vercel, respostas da API sem cache, recusa de pedidos de outro site, bloqueio de 15 minutos por e-mail após 8 senhas erradas, teto de 10 MB e de 600 pedidos por minuto, e sem cabeçalho `Server`. Corrigiu uma falha: depois de excluir a conta, outro aparelho conectado ainda gravava dados órfãos por até 60 minutos. Criou o [docs/LGPD.md](LGPD.md), com inventário de dados, operadores, direitos do titular, riscos e nove pendências que dependem de Lucas, e a skill local `.claude/skills/lgpd`. Não existe uma skill de LGPD pronta para instalar; o catálogo tem plugins de privacidade baseados no GDPR. Nenhuma RN numerada mudou. Commits `b443b5c`, `07ba057` e `faa15a7`, enviados ao GitHub com autorização de Lucas. A Vercel já publicou os cabeçalhos. Consulte [testes](VALIDACAO.md).

## 18/12/2026 · Conferência das estratégias do quiz

Codex implementou e Claude Code documentou. A pergunta de ritmo e prazo confere a quantidade antes da data e mostra se o prazo cabe no ritmo escolhido. Ela também avisa quando a opção Mais proteínas não cabe. A pergunta de distribuição mostra os gramas ou o motivo de cada opção e não avança com uma estratégia bloqueada se houver outra compatível. O resultado explica o bloqueio e oferece "Trocar estratégia" e "Rever ritmo e prazo". Os limites e as RNs numeradas não mudaram. Commits `40affa8` e `f889e06`. Consulte [regras](REGRAS.md#conferência-das-respostas) e [testes](VALIDACAO.md).

## 18/12/2026 · Data da meta de peso

O quiz ganhou a opção **Definir meta de peso** e um calendário em **Data da meta**. A sugestão de prazo, o ritmo e o déficit inicial usam os dias exatos. Hoje e Metas mostram a data final. A API ainda lê os planos em semanas sem migração. Nenhuma RN numerada mudou.

## 18/12/2026 · Planejamento de peso e distribuição personalizada

O quiz diferencia cinco objetivos e considera a rotina de treino no cálculo de proteína. Inclui déficit gradual ou moderado, quantidade a perder, prazo opcional, explicação e ajuste em gramas ou porcentagens. O plano guarda apenas os dados de prazo confirmados além das metas existentes. Hoje e Metas exibem a data final. Planos antigos continuam válidos. Não houve migração em massa ou mudança em RN numerada. Consulte [regras](REGRAS.md#quiz-de-metas) e [testes](VALIDACAO.md).

## 18/12/2026 · Metas de nutrientes e fibras

O quiz sugere gorduras e fibras, com revisão antes de salvar. O limite opcional de carboidratos considera a proteína e a gordura estimadas. Hoje e Alimentação mostram quatro círculos com detalhamento por alimento. O cadastro manual, código de barras, Groq, refeições, histórico, relatório e importação do SQLite passaram a aceitar fibras. A RN06 foi ampliada. Os planos antigos mantêm sua vigência. O catálogo de 91 alimentos foi atualizado e a segunda execução não alterou registros. Consulte [regras e fontes](REGRAS.md#quiz-de-metas) e [validação](VALIDACAO.md).

## 18/12/2026 · Vídeos dos exercícios (Claude Code)

Lucas pediu para anexar o máximo possível de vídeos aos exercícios. Os exercícios com vídeo específico passaram de 16 para 273 dos 304; os outros 31 continuam com a busca no YouTube porque não apareceu um vídeo em português do mesmo movimento que aceitasse incorporação. A busca foi feita exercício por exercício no YouTube, preferindo vídeos em português que mostram exatamente o movimento; cada ID foi conferido pelo oEmbed e pelo título ([lista](videos-verificados.txt)). O agachamento goblet com kettlebell usa o mesmo vídeo do goblet com halter, e o push press com halteres usa a versão unilateral. Nenhum vídeo foi revisado por profissional. Nenhuma RN numerada mudou.

## 17/12/2026 · Registro de refeição com IA mais rápido (Claude Code)

Lucas pediu para melhorar a inserção com IA, sem importar bases públicas. A IA agora estima, na mesma chamada, os alimentos que não estão no catálogo; eles aparecem como "Novo · estimado pela IA" e só viram alimentos do usuário ao gravar. Enter envia a descrição, o campo esvazia e passa a perguntar "Faltou algum alimento?", acrescentando itens sem apagar os anteriores (também por foto). A regra de IA mudou: antes ela não estimava nutrientes na refeição. A chamada real à GroqCloud com o esquema novo não foi testada.

## 17/12/2026 · Bike indoor (spinning) (Claude Code)

Lucas pediu a aula de bike indoor/spinning entre as atividades. Entrou "Bike indoor (spinning)" com METs da página de ciclismo do Compêndio de 2024: Leve 5 (01216, estacionária a 60 W), Moderada 6,8 (01200, estacionária em geral) e Intensa 9 (01270, aula de spinning/RPM). A escolha de Leve e Moderada foi do agente, seguindo o padrão das outras atividades; a aula de spinning tem código próprio. O cálculo continua `(MET − 1) × peso × minutos / 60`. Nenhuma RN numerada mudou.

## 17/12/2026 · Quiz de metas e ajustes para celular (Claude Code)

Lucas pediu um quiz em Metas e aprovou quatro decisões: calcular calorias, proteína e carboidratos opcionais; ajustar o objetivo em percentual do gasto (−20%, 0, +10%); não guardar as respostas; e, em casos sensíveis, calcular com aviso. O quiz usa Mifflin-St Jeor com fator de atividade da rotina sem treinos e preenche o formulário para revisão. A proteína por kg (1,6 ou 1,2) foi escolhida pelo agente e está marcada para revisão em [REGRAS](REGRAS.md#quiz-de-metas).

Durante o trabalho, Lucas pediu melhorar a visualização no celular. A revisão em 375 px corrigiu o gráfico do histórico (texto ilegível), a tabela "Dia a dia" (virou cartões), os botões de escolha e os botões de período. Depois Lucas apontou o cartão de calorias "estranho" e pediu tudo mais limpo no celular: o título do cartão subiu para o topo e o anel ganhou a mesma proporção do computador (Lucas achou o anel pequeno em comparação), Alimentação e Treinos ganharam uma versão compacta do cartão, os cartões de refeição separaram horário e carboidratos, a atividade do dia ficou com os botões alinhados e as refeições em Metas passaram de quatro para duas linhas.

Antes disso, a publicação parou no Render: a versão nova falha ao abrir com `TimeoutException` ao conectar no Atlas, provavelmente por falta de `0.0.0.0/0` no Network Access. A versão antiga continua no ar e não envia `treinos` em `/api/dia`, o que deixava o site da Vercel em branco depois do login. Agora aparece o aviso de erro (`ProtecaoDeErro`).

Nenhuma RN numerada do TCC mudou. As regras novas do quiz estão em REGRAS.

## 17/12/2026 · MongoDB Atlas (Claude Code)

Lucas aprovou a Etapa 4 com três decisões: migrar todos os registros do SQLite, usar o Atlas gratuito (M0) sem MongoDB local e publicar depois com API no Render e páginas na Vercel. O EF Core e o SQLite deram lugar ao `MongoDB.Driver`. Os IDs inteiros continuam, com contador atômico por coleção, para não alterar a API nem o frontend. As datas guardam a hora local sem fuso, como antes. As operações críticas ficaram atômicas sem transações. A cota da IA passou a reservar antes da chamada e devolver em caso de falha. A sessão de treino usa versão no filtro e a confirmação de sugestão foi condicionada. As chaves do cookie foram para o banco, então o login sobrevive a reinícios da hospedagem. O importador `--importar-sqlite` copia o SQLite anterior, com IDs e chaves, e confere as contagens. Testes de integração em C# e o teste em Node passaram a usar bancos descartáveis `tatufit_teste_*`.

Nenhuma RN numerada do TCC mudou. Mudaram duas regras auxiliares: a cota não ultrapassa o limite com pedidos simultâneos, e uma refeição só aceita alimentos da base ou do próprio usuário. Depois que Lucas configurou o Atlas, os testes rodaram no cluster real: Node 10/10 e C# 11 + 30. A primeira rodada revelou que o início da sessão de treino mudava de precisão entre a resposta e a leitura. O valor passou a ser arredondado ao milissegundo. Veja [VALIDACAO](VALIDACAO.md#mongodb-etapa-4).

Com a autorização de Lucas, o `--importar-sqlite` copiou o banco real para o `tatufit` no Atlas, com contagens conferidas: 1 conta, 91 alimentos, 1 plano, 1 refeição, 2 treinos, 1 ficha, 1 sugestão, 1 uso de IA e 1 chave de login. O SQLite ficou intacto como backup.

Lucas conferiu o site com a própria conta e confirmou os dados. Para a publicação, pediu que o primeiro passo seja um repositório no GitHub e escolheu repositório privado. O histórico foi conferido antes do envio: nenhum segredo, banco ou arquivo grande. O e-mail pessoal de Lucas aparece só como autor dos commits. Lucas criou `rezZao/tatufit` (privado) e a branch `main` foi enviada. No Render, o Blueprint foi associado ao serviço `docecontrole-api` que já existia na conta, agora no plano Free, com as variáveis secretas cadastradas por Lucas no painel. A API respondeu `/saude` com "ok" e `/api/conta` com 401 sem login. A Vercel publicou as páginas em `tatufit.vercel.app`. Depois do login a tela ficou branca: `/api/dia` veio sem `treinos`, sinal de que o Render ainda serve uma versão antiga da API. As páginas ganharam `ProtecaoDeErro`, que mostra um aviso com botão de recarregar em vez da página em branco.

## 17/12/2026 · Iniciador único (Claude Code)

Lucas relatou que havia dois iniciadores e que o da chave acabava abrindo uma segunda instância do site. `Ativar-GroqCloud.cmd` foi removido. Agora `Iniciar-TatuFit.cmd` pergunta a chave: colar ativa e testa a GroqCloud, campo vazio inicia sem IA e Esc cancela. Nos dois casos, o navegador abre sozinho. Os textos de Conta e Metas, o README e o mapa técnico apontam para o iniciador único. Sem alteração de RN. Consentimento, cota e teste com o arroz fictício foram mantidos.

## 17/12/2026 · Biblioteca de treino e ativação assistida

- `c2d4a66` preservou os códigos das fichas antigas e ampliou a biblioteca de 16 para 304 movimentos. Os arquivos de duas posições estão no projeto sob licença CC0.
- `b37ea2e` substituiu os desenhos anteriores e acrescentou busca combinada, filtro de equipamento, paginação e busca de vídeos para os novos exercícios.
- `659a457` acrescentou um iniciador Windows para testar a GroqCloud sem salvar a chave. O teste usa um exemplo fictício e exige a identificação de arroz com a quantidade esperada.
- Sem alteração das regras numeradas do TCC. A hospedagem não foi publicada.

## 17/12/2026 · GroqCloud

Lucas escolheu usar somente uma IA em nuvem, priorizando o plano gratuito. A publicação fica para depois. O commit `9a500d4` removeu a integração anterior, introduziu a GroqCloud com Qwen 3.8 27B e separou o consentimento. O commit `fc14bb1` adicionou a seleção de páginas, conversão em JPEG e revisão dos textos. Nenhuma RN numerada mudou. A comparação de qualidade com provedores reais permanece pendente.

## 17/12/2026 · Fichas e ativação local da IA

Lucas pediu uma experiência de treino com exercícios reconhecíveis, o fim das faixas nos avisos e a configuração da Anthropic. O SQLite atende a esta entrega e os registros existentes foram preservados. A migração para MongoDB segue separada. Nenhuma RN numerada do TCC mudou nesta entrega.

| Commit | Mudança |
|---|---|
| `23e1264` | Avisos sem faixa lateral e mensagem da IA integrada ao formulário. |
| `147b1d8` | Catálogo, fichas, progresso por usuário e conclusão única no diário. |
| `762336d` | Ilustrações próprias, vídeos externos, montagem, execução, retomada e correção do horário UTC no SQLite. |
| `a97a5c5` | Iniciadores Windows, verificação de modelo, transparência do consentimento e testes simulados de IA. |

Os resultados e as pendências ficam em [VALIDACAO.md](VALIDACAO.md). A conexão com a conta da Anthropic aguarda chave privada fornecida localmente.

## 17/12/2026 · TatuFit

O produto passou a ser um diário para uso pessoal e entre amigos, com possível comercialização futura. Lucas escolheu TatuFit e o tatu como símbolo. A identidade técnica foi preservada para não invalidar caminhos, cookies e registros.

| Commit | Mudança |
|---|---|
| `07f5ba3` | Retirados limite de tempo sem comer, notificações, consulta periódica, campo da IA e `GET /api/jejum`. RN15 mantém o aviso de orientação profissional. |
| `16840e4` | Marca, favicon, ilustração, tema, navegação e entrada responsiva. |
| `a4211d1` | Metas de kcal, totais, porções e painel. RN03 e RN05 condicionadas ao limite de carboidratos. RN06 estendida para energia. |
| `a063131` | Treinos, estimativas, valor informado, escolha de percentual, ajuste por vigência e testes de isolamento. |
| `5379d18` | Energia de rótulos, leitura de produtos, histórico e ajustes de layout. |
| `00ab03f` | Onze verificações de funções puras em C#. |

A primeira versão usa meta base manual. O cálculo automático de perfil depende de novas decisões. A antiga RN08 continua desativada. A atualização do esquema SQLite é aditiva. A aplicação local foi reiniciada e testada sem publicação. Veja [validação](VALIDACAO.md).

## 17/12/2026 · Etapa 1 · Dieta geral

**Objetivo atingido** — A pessoa define suas metas de alimentação e revisa os valores de um plano importado. A aplicação mantém as refeições e o acompanhamento sem exigir dados de diabetes.

### Mudanças verificáveis

| Commit local | Conteúdo |
|---|---|
| `48d41d0` | Base independente preparada a partir da referência `ae7b53c`. Configuração de segredos por ambiente e pasta isolada para SQLite e chaves. |
| `46ac388` | Domínio, mapeamento, DTOs, endpoints, histórico e relatório atualizados. Substituição transacional do plano na mesma data. |
| `d0281ed` | Transcrição do plano alimentar, esquema e validação dos campos retornados. |
| `274e590` | Navegação, painel, gráficos e relatórios. Jejum isolado em um provedor próprio. |
| `8115567` | Metas, cadastro, conta, importação e instruções da versão Windows. |
| `30ec784` | Testes de integração reproduzíveis e provedor local simulado. |
| `6b1e0b6` | Correção do estado de revisão após salvar as metas. |
| `cf049a1` | Link de confirmação com área de toque maior em tela estreita. |
| `2ff3cfc` | Preenchimento manual em destaque, importação recolhível, validação por campo, prévia da divisão e clareza sobre dados ausentes na importação. |

Para listar os arquivos por alteração, use `git show --stat` seguido do identificador do commit. O repositório local começou sem o histórico da cópia de referência. O primeiro commit já contém o ajuste de configuração.

### Impacto sobre o TCC

- `Prescricao` passou a `PlanoAlimentar` e a declaração `ConfirmaPrescricaoProfissional` deixou de existir. Permanecem o consentimento de saúde, a autorização opcional de IA e a confirmação de envio de documento.
- Foram retirados `RegistroGlicemia`, `SituacaoGlicemia`, `ClassificarGlicemia`, `GlicemiaMin`, `GlicemiaMax`, `LembreteInsulina`, `ConfirmacaoLembrete` e os respectivos campos, telas, gráficos e rotas. A parte de jejum de `Lembretes.tsx` foi separada em `Jejum.tsx`.
- **RN08 descontinuada** por tratar da comparação de glicemia. **RN15 adaptada** ao aviso geral de acompanhamento alimentar. **RN03, RN05 e RN06 preservadas**. Os vínculos com o código estão em [REGRAS.md](REGRAS.md).
- O diagrama de entidades atualizado está em [REFERENCIA.md](../REFERENCIA.md). A documentação acadêmica externa ao repositório não foi alterada.

### Compatibilidade

| Anterior | Atual |
|---|---|
| Tela `/prescricao` | `/metas` |
| `GET` e `PUT /api/prescricao` | `GET` e `PUT /api/metas` |
| `POST /api/ia/prescricao` | `POST /api/ia/plano-alimentar` |
| `/api/glicemias` e `/api/lembretes` | Removidos |
| `temPrescricao`, `prescricao` e `prescricaoVigente` | `temPlanoAlimentar`, `planoAlimentar` e `planoAlimentarVigente` |
| Banco SQLite original | Novo arquivo `dieta/dieta.db` na pasta base, com chaves separadas e sem migração. |
| Chave em arquivo de configuração local | Variável de ambiente `IA__ChaveApi` ou `ANTHROPIC_API_KEY`. |

O frontend e a API precisam ser atualizados juntos. As contas de teste antigas permanecem na versão original. A sessão da nova versão sobrevive ao reinício quando a pasta de dados é mantida. Consulte os [resultados dos testes](VALIDACAO.md) e o [estado para continuidade](../CONTINUIDADE.md).

## Atualizações futuras

Em cada etapa, registrar data, objetivo, commits, interfaces e dados afetados, mudanças de RNs, decisões de usabilidade, validações executadas e pendências. Manter o registro anterior para permitir rastrear mudanças de escopo.
