# Referência técnica do TatuFit

Este mapa descreve o código do diário de alimentação e treinos. Para saber o que fazer depois, leia [CONTINUIDADE.md](CONTINUIDADE.md). O [README](README.md) cobre execução, variáveis e publicação.

## Arquitetura

```mermaid
flowchart LR
    UI["React e TypeScript"] -->|"/api e cookie"| API["ASP.NET Core 10"]
    API --> Dia["ServicoDia"]
    API --> Regras["Regras e entidades"]
    Dia --> Regras
    Dia --> EF["BancoDeDados e EF Core"]
    API --> EF
    EF --> DB[("SQLite")]
    API -->|Com consentimento| IA["GroqCloud"]
    API -->|Número do produto| OFF["Open Food Facts"]
```

O Vite compila o site para a pasta `wwwroot` da API no uso local. Com Vercel e Render, o navegador acessa apenas o domínio do site. A Vercel encaminha as chamadas `/api` à API. O cliente usa `credentials: 'same-origin'`.

## Backend

Os caminhos abaixo partem de [backend/DoceControle.Api](backend/DoceControle.Api/).

| Arquivo | Responsabilidade |
|---|---|
| `Program.cs` | Configuração, pasta de dados, SQLite, DataProtection, cookie, limites de entrada, inicialização, arquivos estáticos e rotas. |
| `Contratos.cs` | Requisições, respostas e erros. Manter em sincronia com `frontend/src/api.ts`. |
| `Dominio/Entidades.cs` | Entidades do diagrama de classes e geração da divisão de metas em `PlanoAlimentar.GerarDieta`. |
| `Dominio/Regras.cs` | Funções puras de divisão, nutrientes, exemplos, calorias, METs, ajuste de meta, normalização, validação e textos fixos. |
| `Dados/BancoDeDados.cs` | Mapeamento do EF Core, relacionamentos, índices e carga inicial a partir de `Dados/alimentos.json`. |
| `Endpoints/EndpointsConta.cs` | Cadastro, sessão, consentimento, assinatura simulada e exclusão. |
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
| `Usuario` | Id numérico, nome, e-mail normalizado único, hash da senha, datas de consentimento e criação. `Plano` é a assinatura Gratuito ou Premium. |
| `PlanoAlimentar` | Um registro por usuário e data de vigência, com índice único composto. Meta base de kcal, percentual de ajuste, carboidratos, proteína e modo de divisão. |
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
| Início | `main.tsx`, `App.tsx`, `conta.tsx` e `api.ts` controlam rotas, sessão e acesso à API. |
| Entrar e cadastrar | `paginas/Entrada.tsx` oferece login e consentimentos separados. |
| Hoje | `paginas/Painel.tsx` mostra o dia escolhido, saldo, refeições e outros registros. |
| Fichas | `paginas/Fichas.tsx` contém editor, lista, sessão e links. `componentes/Movimento.tsx` exibe as duas posições em WebP. [Origem das imagens](docs/EXERCICIOS.md). Ao ampliar o catálogo, mantenha os códigos históricos e atualize desenhos, vídeos, testes e regras. |
| Treinos | `paginas/Treinos.tsx` registra e edita atividades. `componentes/Energia.tsx` exibe o mesmo cálculo em Hoje, Treinos e Alimentação. |
| Alimentação | `paginas/Dieta.tsx` exibe a divisão diária e até quatro exemplos por refeição. |
| Metas | `paginas/Metas.tsx` aceita entrada manual e revisão de dados importados. |
| Registrar | `paginas/Refeicao.tsx`, `componentes/NovoAlimento.tsx` e `codigoDeBarras.ts` tratam busca, porções, edição, IA e códigos. |
| Histórico e relatório | `paginas/Historico.tsx` fornece tabela e resumo também usados em `paginas/Relatorio.tsx`. `componentes/Graficos.tsx` mostra carboidratos. |
| Conta e navegação | `paginas/Mais.tsx` e `paginas/Conta.tsx` reúnem atalhos, assinatura, consentimento de IA e exclusão. |
| Interface compartilhada | `componentes/Base.tsx`, `Marca.tsx` e `AlternarTema.tsx`, além de `icones.ts`, `tema.ts`, `util.ts` e `estilo.css`. |

## Persistência e compatibilidade

A coluna `Usuarios.ConsentimentoGroqEm` começa vazia nas contas anteriores. O aceite antigo não libera o envio ao novo provedor. `CargaInicial.AtualizarEsquemaAsync` verifica as colunas do SQLite e executa atualizações aditivas em transação. `MetaCaloriasDia` e `PercentualTreino` são opcionais. A coluna `LimiteCarboDia` do esquema anterior não aceita nulo. O valor interno zero significa ausência de limite no plano e sai como `null` nos contratos. Um limite individual de zero continua válido em divisão personalizada com limite diário positivo. Colunas antigas de jejum são ignoradas. Em banco novo elas não são criadas.

## Fluxos que atravessam várias camadas

- **Treino** — `ServicoDia` consulta atividades e refeições por usuário e período. A meta final é derivada na leitura para não acumular ajustes ao salvar novamente. Alterar a data move o gasto para o novo dia. O histórico usa o plano vigente em cada data.

- **Metas** — O formulário envia `PUT /api/metas`. A API valida, ordena as refeições, aplica a divisão e substitui o plano da mesma data em transação. O painel e o histórico selecionam o plano vigente para cada dia.
- **Refeição** — A API recebe identificadores e quantidades, busca os alimentos, confirma uma sugestão quando aplicável, grava os itens e recalcula avisos. O painel agrupa pelo nome normalizado da refeição. Registros sem correspondência continuam nos totais.
- **Transcrição** — O navegador prepara a foto ou converte as páginas selecionadas do PDF em JPEG com `paginas/pdfPlano.ts`, o servidor valida o envio, confere a autorização e usa o esquema de plano alimentar. O resultado saneado volta ao formulário. Somente salvar as metas persiste um plano.

Consulte os [contratos HTTP](docs/API.md), as [regras de negócio](docs/REGRAS.md) e os [testes](docs/VALIDACAO.md) antes de alterar esses fluxos.
