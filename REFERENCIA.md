# Referência técnica do TatuFit

Este mapa descreve o código do diário de alimentação e treinos. Para saber o que fazer depois, leia [CONTINUIDADE.md](CONTINUIDADE.md). O [README](README.md) cobre execução, variáveis e publicação.

## Arquitetura

```mermaid
flowchart LR
    UI["React e TypeScript"] -->|"/api e cookie"| API["ASP.NET Core 10"]
    API --> Dia["ServicoDia"]
    API --> Regras["Regras e entidades"]
    Dia --> Regras
    Dia --> EF["BancoDeDados e MongoDB.Driver"]
    API --> EF
    EF --> DB[("MongoDB Atlas")]
    API -->|Com consentimento| IA["GroqCloud"]
    API -->|Número do produto| OFF["Open Food Facts"]
```

O Vite compila o site para a pasta `wwwroot` da API no uso local. Com Vercel e Render, o navegador acessa apenas o domínio do site. A Vercel encaminha as chamadas `/api` à API. O cliente usa `credentials: 'same-origin'`.

## Backend

Os caminhos abaixo partem de [backend/DoceControle.Api](backend/DoceControle.Api/).

| Arquivo | Responsabilidade |
|---|---|
| `Program.cs` | Configuração, conexão com o MongoDB, modo `--importar-sqlite`, DataProtection, cookie e conferência da conta a cada pedido, limites de entrada e geral, teto do corpo, inicialização, arquivos estáticos e rotas. |
| `Servicos/Seguranca.cs` | Cabeçalhos de segurança e CSP (iguais aos de `frontend/vercel.json`), sem cache na API, recusa de pedidos de outro site, bloqueio por e-mail após senhas erradas (`ProtecaoLogin`) e recusa do cookie de conta excluída ou de login encerrado ao sair ou trocar a senha (`ContasAtivas`, pela versão da sessão). Ver [docs/LGPD.md](docs/LGPD.md). |
| `Contratos.cs` | Requisições, respostas e erros. Manter em sincronia com `frontend/src/api.ts`. |
| `Dominio/Entidades.cs` | Entidades do diagrama de classes e geração da divisão de metas em `PlanoAlimentar.GerarDieta`. |
| `Dominio/Regras.cs` | Funções puras de divisão, nutrientes, exemplos, calorias, METs, ajuste de meta, normalização, validação e textos fixos. |
| `Dados/BancoDeDados.cs` | Coleções do MongoDB, contadores de ID, serialização de datas, índices, cota atômica da IA e carga inicial a partir de `Dados/alimentos.json`. |
| `Dados/ChavesSessaoMongo.cs` | Chaves do cookie de login na coleção `chavesSessao`. |
| `Dados/ImportadorSqlite.cs` | Cópia única do SQLite anterior para o MongoDB, com conferência de contagens. |
| `Endpoints/EndpointsConta.cs` | Cadastro (só maiores de 18, senha de 12 caracteres), sessão com versão (`Sessao`), saída em todos os aparelhos, consentimento, versão dos termos (`Termos`), correção de nome, e-mail e senha, exportação dos dados, assinatura simulada e exclusão. |
| `Endpoints/EndpointsMetas.cs` | Leitura e gravação do plano por vigência, validação de calorias e percentual de ajuste. |
| `Dominio/CatalogoExercicios.cs`, `Dominio/Fichas.cs` e `Endpoints/EndpointsFichas.cs` | Catálogo, validação de ficha, cópia ao iniciar e progresso por versão. |
| `Endpoints/EndpointsTreinos.cs` | Catálogo de atividades, validação e gravação do gasto, edição e exclusão por usuário. |
| `Endpoints/EndpointsRegistros.cs` | Criação, consulta, edição e exclusão de refeições, dia, histórico e relatório. |
| `Endpoints/EndpointsAlimentos.cs` | Busca, cadastro, exclusão e consulta por código de barras. |
| `Endpoints/EndpointsIA.cs` | Autorização de uso, cota, tratamento de arquivos e propostas de IA. |
| `Servicos/ServicoDia.cs` | Formatos locais de data e hora, conversões, vigência, totais, saldo, avisos e agregações por período. |
| `Servicos/IA/ServicoIA.cs` | Interface do provedor e implementação para ambiente sem chave. |
| `Servicos/IA/AtivarGroq.cs` | O iniciador único `Iniciar-TatuFit.cmd` liga o modo interativo (`IA__AtivarGroq=true`). `SolicitarChave` devolve `Cancelar`, `SemIA` (campo vazio ou entrada redirecionada) ou `ComChave`. A chave entra pelo ambiente do processo e o teste usa um item fictício. |
| `Servicos/IA/ServicoIAGroq.cs` | Instruções, esquemas JSON, requisição HTTP para a GroqCloud e erros do provedor. |
| `Servicos/IA/PlanoAlimentarLido.cs` | Resultado da transcrição, validação de campos e resposta para revisão. |
| `Servicos/ConsultaCodigoBarras.cs` | Consulta ao catálogo externo e interpretação das informações do produto. |
| `Servicos/Apoio.cs` | Pagamento simulado e remoção de metadados de JPEG. |

## Modelo de dados atual

```mermaid
erDiagram
    Usuario ||--o{ Ficha : monta
    Usuario ||--o| SessaoTreino : executa
    Usuario ||--o{ Treino : realiza
    Usuario ||--o{ PlanoAlimentar : define
    PlanoAlimentar ||--|{ MetaDeRefeicao : distribui
    Usuario ||--o{ RegistroRefeicao : registra
    RegistroRefeicao ||--|{ ItemRefeicao : contem
    Alimento ||--o{ ItemRefeicao : identifica
    Usuario o|--o{ Alimento : cria
    Usuario ||--o{ SugestaoIA : recebe
    SugestaoIA o|--o{ ItemRefeicao : origina
    Usuario ||--o{ UsoIA : acumula
```

| Entidade | Dados e relações relevantes |
|---|---|
| `Usuario` | Id numérico, nome, e-mail normalizado único, hash da senha, datas de consentimento e criação. `Plano` é a assinatura Gratuito ou Premium. `VersaoSessao` sobe ao sair ou trocar a senha. `VersaoTermos`, `TermosAceitosEm` e `MaioridadeDeclaradaEm` registram o aceite da política (0 e vazio nas contas anteriores a 18/12/2026). |
| `PlanoAlimentar` | Um registro por usuário e data de vigência, com índice único composto. Meta base de kcal, percentual de ajuste, carboidratos, proteína, gorduras, fibras, modo de divisão e `MetaPerdaPeso?` opcional embutida (quilos, início e fim, com semanas apenas nos planos antigos). |
| `MetaDeRefeicao` | Nome, horário, ordem e valores por refeição, vinculados por `PlanoAlimentarId`. |
| `RegistroRefeicao` | Usuário, data e hora local, nome da refeição e itens. Índice por usuário e data/hora. |
| `ItemRefeicao` | Quantidade em gramas e referências ao registro, alimento e eventual sugestão. Os nutrientes são calculados com o alimento associado. |
| `Ficha` | Plano ordenado em PlanoJson por usuário. |
| `SessaoTreino` | Uma por usuário. GUID, InicioUtc, PlanoJson, SeriesJson e Versao para concorrência. |
| `Treino` | ExecucaoJson opcional guarda o nome da ficha e as séries realizadas. Data/hora, atividade, intensidade, minutos e kcal ativas. Peso nulo indica valor informado. Índice por usuário e data/hora. Exclusão em cascata com a conta. |
| `Alimento` | Kcal informadas ou calculadas. Nutrientes por 100 g, categoria, porção, origem, tipos e ordem. `UsuarioId` nulo identifica o catálogo comum. Índices em `NomeBusca` e `CodigoBarras`. |
| `SugestaoIA` | Entrada por texto ou foto, data, itens estruturados em JSON e confirmação. |
| `UsoIA` | Contador único por usuário e data do servidor. |

Ao excluir um plano, o EF remove as metas dependentes. A exclusão de refeição remove os itens. Um alimento utilizado não pode ser excluído isoladamente. Excluir uma sugestão desvincula os itens existentes. A exclusão da conta começa pelas refeições, passa pelos alimentos próprios e remove o usuário com os demais dependentes.

## Frontend

Os caminhos abaixo partem de [frontend/src](frontend/src/).

| Tela ou módulo | Arquivos e fluxo |
|---|---|
| Início | `main.tsx`, `App.tsx`, `conta.tsx` e `api.ts` controlam rotas, sessão e acesso à API. `componentes/ProtecaoDeErro.tsx` mostra um aviso com botão de recarregar quando uma tela quebra. `componentes/Energia.tsx` tem a opção `compacto`, usada em Alimentação e Treinos. |
| Entrar e cadastrar | `paginas/Entrada.tsx` oferece login, declaração de 18 anos ou mais e consentimentos separados. `paginas/Privacidade.tsx` é a política de privacidade, aberta a todos em `/privacidade`. `componentes/TermosAtualizados.tsx` pede o aceite dos termos novos às contas antigas. |
| Nutrientes | `componentes/Macros.tsx` usa os totais de `ServicoDia` e agrupa os itens das refeições e dos demais registros por código de alimento. |
| Hoje | `paginas/Painel.tsx` mostra o dia escolhido, saldo, refeições e outros registros. |
| Fichas | `paginas/Fichas.tsx` contém editor, lista, sessão e o componente `Video`. Ele abre um `dialog` sob demanda, cria o iframe do YouTube com ID validado e o remove no fechamento. Estilos em `paginas/fichas.css`. `componentes/Movimento.tsx` exibe as duas posições em WebP. [Origem das imagens](docs/EXERCICIOS.md). Ao ampliar o catálogo, mantenha os códigos históricos e atualize desenhos, vídeos, testes e regras. |
| Treinos | `paginas/Treinos.tsx` registra e edita atividades. `componentes/Energia.tsx` exibe o mesmo cálculo em Hoje, Treinos e Alimentação. |
| Alimentação | `paginas/Dieta.tsx` exibe a divisão diária e até quatro exemplos por refeição. |
| Planejamento de peso | `paginas/MetaPeso.tsx` exibe a data escolhida no quiz ou calcula a data dos planos antigos em semanas em Metas e no dia consultado. `paginas/AjusteMacros.tsx` recalcula a distribuição durante a revisão do quiz. |
| Metas | `paginas/Metas.tsx` aceita entrada manual e revisão de dados importados. `paginas/QuizMetas.tsx` faz as perguntas do quiz e `paginas/calculoMetas.ts` calcula a sugestão (funções puras, testadas em `testes/quiz-metas.test.mjs`). `conferirEstrategias` calcula as quatro estratégias para as perguntas de prazo e distribuição e para o resultado. `erroQuilos` e `erroDistribuicao` devolvem a mensagem de cada limite. |
| Registrar | `paginas/Refeicao.tsx` separa o rascunho da lista editável. `componentes/ChatEstimativa.tsx` e `componentes/chat.css` atendem à refeição e ao cadastro em `componentes/NovoAlimento.tsx`. `codigoDeBarras.ts` faz a leitura local. |
| Fotos | `componentes/SeletorFoto.tsx` separa câmera e galeria nos chats, no código de barras e em `paginas/Metas.tsx`, que também aceita PDF. Usa `capture="environment"` em aparelhos de toque compatíveis. Nos demais, `camera.ts` abre o vídeo com permissão do navegador, captura um JPEG e libera as faixas de vídeo. |
| Histórico e relatório | `paginas/Historico.tsx` fornece tabela e resumo também usados em `paginas/Relatorio.tsx`. `componentes/Graficos.tsx` mostra carboidratos e ajusta a largura do desenho à do cartão. No celular, a tabela vira cartões por dia (`.tabela-cartoes`). |
| Conta e navegação | `paginas/Mais.tsx` e `paginas/Conta.tsx` reúnem atalhos, assinatura, consentimento de IA, "Baixar meus dados" e exclusão. `componentes/DadosDeAcesso.tsx` altera nome, e-mail e senha. |
| Interface compartilhada | `componentes/Base.tsx`, `Marca.tsx` e `AlternarTema.tsx`, além de `icones.ts`, `tema.ts`, `util.ts` e `estilo.css`. |

## Persistência e compatibilidade

O banco é o MongoDB, acessado pelo `MongoDB.Driver` sem ORM. Coleções: `usuarios`, `planos` (metas de refeição embutidas), `alimentos`, `refeicoes` (itens embutidos, cada um com o `AlimentoId`), `treinos`, `fichas`, `sessoesTreino`, `sugestoesIA`, `usosIA`, `contadores` e `chavesSessao`.

- **IDs** — Os contratos continuam com IDs inteiros. A coleção `contadores` guarda o último ID de cada coleção e `ReservarIdsAsync` o incrementa de forma atômica. A importação preserva os IDs do SQLite e ajusta os contadores.
- **Datas** — `DateTime` guarda o relógio local sem fuso, como o SQLite fazia, e volta como `Unspecified`. `DateOnly` e `TimeOnly` ficam como texto `aaaa-mm-dd` e `HH:mm:ss`. Não troque esses serializadores sem migrar os dados.
- **Sem transações** — O código funciona num cluster M0 sem depender de transações. Cada operação crítica é atômica num documento: cota (`ReservarUsoIAAsync` incrementa só abaixo do limite, com índice único por conta e dia), sessão de treino (índice único por usuário e versão no filtro), confirmação de sugestão (atualização condicionada a `Confirmada = false`) e e-mail único. A meta do dia remove e grava de novo, protegida pelo índice único `UsuarioId + VigenteDesde`.
- **Cota da IA** — O uso é reservado antes da chamada e devolvido se a IA falhar. A conta continua a contar só usos bem-sucedidos, agora sem ultrapassar o limite com pedidos simultâneos.
- **Exclusão de conta** — Sem cascata no banco: `EndpointsConta.Excluir` apaga cada coleção da conta e, por último, o usuário.

A propriedade `Usuario.ConsentimentoGroqEm` começa vazia nas contas anteriores. O aceite antigo não libera o envio ao novo provedor. `MetaCaloriasDia` e `PercentualTreino` são opcionais. `LimiteCarboDia` herdou do SQLite a ausência de nulo. O valor interno zero significa ausência de limite no plano e sai como `null` nos contratos. Um limite individual de zero continua válido em divisão personalizada com limite diário positivo. Colunas antigas de jejum são ignoradas. Em banco novo elas não são criadas.

## Fluxos que atravessam várias camadas

- **Treino** — `ServicoDia` consulta atividades e refeições por usuário e período. A meta final é derivada na leitura para não acumular ajustes ao salvar novamente. Alterar a data move o gasto para o novo dia. O histórico usa o plano vigente em cada data.

- **Metas** — O formulário envia `PUT /api/metas`. A API valida, ordena as refeições, aplica a divisão e substitui o plano da mesma data em uma operação no MongoDB. O painel e o histórico selecionam o plano vigente para cada dia.
- **Chat da refeição** — `Endpoints/RevisaoSugestao.cs` usa apenas a parte da sugestão pendente ainda em revisão. `ServicoIAGroq.RevisarAsync` pede operações por número do item. A API confere cada operação e a versão do conteúdo antes de substituir o JSON da pendência. A interface reaproveita os itens intactos e suas propostas locais. Uma nova rodada após adicionar usa `acrescentar` e preserva o trecho anterior. O chat de um único alimento usa a estimativa anterior do navegador e não cria pendência.
- **Refeição** — A API recebe identificadores e quantidades, busca os alimentos, confirma uma sugestão quando aplicável, grava os itens e recalcula avisos. O painel agrupa pelo nome normalizado da refeição. Registros sem correspondência continuam nos totais.
- **Transcrição** — O navegador prepara a foto ou converte as páginas selecionadas do PDF em JPEG com `paginas/pdfPlano.ts`, o servidor valida o envio, confere a autorização e usa o esquema de plano alimentar. O resultado saneado volta ao formulário. Somente salvar as metas persiste um plano.

Consulte os [contratos HTTP](docs/API.md), as [regras de negócio](docs/REGRAS.md) e os [testes](docs/VALIDACAO.md) antes de alterar esses fluxos.

## Atualização das fibras

`CargaInicial` lê `Dados/alimentos.json`. Um banco novo recebe as fibras na carga inicial. Um banco existente recebe apenas o campo ausente em `alimentos`. O filtro protege alterações concorrentes e preserva inclusive um zero declarado. A correspondência usa nome normalizado na base. Um alimento próprio exige também os mesmos três macronutrientes e ausência de código de barras. Sem correspondência, fica `null`. O importador do SQLite usa a mesma consulta.

Com a API compilada e o ambiente correto, na pasta `backend/DoceControle.Api` execute `dotnet bin/Debug/net10.0/DoceControle.dll --conferir-fibras` para consultar a cobertura. A opção `--atualizar-fibras` aplica os campos ausentes e informa a cobertura sem subir o servidor. Use o mesmo ambiente MongoDB do iniciador. O histórico consulta os alimentos pelo ID. Não é preciso regravar refeições ou planos.
