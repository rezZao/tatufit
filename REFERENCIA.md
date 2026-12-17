# DoceControle — guia de referência

Cópia do projeto no commit `ae7b53c` ("Pasta de dados configurável para a hospedagem"), sem `.git`, `node_modules`
e builds. Serve de base para transformar o app em um **programa de dieta geral (sem foco em diabetes)**, trabalhando
com Claude e Codex. Para rodar: veja `README.md` (precisa de .NET SDK 10 e Node 20+).

Este arquivo pode ser copiado para `AGENTS.md` (Codex) ou `CLAUDE.md` (Claude Code) na raiz do novo projeto.

## Stack

- Backend: C# / ASP.NET Core 10, EF Core, SQLite, minimal APIs — `backend/DoceControle.Api`
- Frontend: React + TypeScript + Vite — `frontend` (o build vai para `backend/DoceControle.Api/wwwroot`)
- IA: Claude via `Servicos/IA/ServicoIAClaude.cs` (modelo e chave em `appsettings.json`, seção `IA`)
- Publicação: Render (API, `Dockerfile` + `render.yaml`), Vercel (site, `frontend/vercel.json`), ou `.exe` no Windows (`publicar.ps1`)
- Nomes de código, rotas e textos em português, sem acento nos identificadores C#

## Mapa do backend

| Arquivo | O que tem |
|---|---|
| `Dominio/Entidades.cs` | Usuario, Prescricao, MetaDeRefeicao, Alimento, RegistroRefeicao, ItemRefeicao, SugestaoIA, RegistroGlicemia, LembreteInsulina, ConfirmacaoLembrete, UsoIA |
| `Dominio/Regras.cs` | Regras puras: divisão do limite entre refeições, porções de exemplo, jejum máximo, validação de código de barras |
| `Servicos/ServicoDia.cs` | Monta o "dia" (metas x consumido), histórico e relatório |
| `Servicos/IA/*` | Sugestão de refeição por texto/foto, estimativa de alimento, leitura de prescrição (foto/PDF) |
| `Servicos/ConsultaCodigoBarras.cs` | Consulta de produto por código de barras |
| `Endpoints/*.cs` | `/conta`, `/assinatura`, `/alimentos`, `/refeicoes`, `/dia`, `/historico`, `/relatorio`, `/prescricao`, `/jejum`, `/lembretes`, `/glicemias`, `/ia/*` |
| `Dados/alimentos.json` | Base de alimentos (carbo, proteína, gordura por 100 g, porção padrão, tipo de refeição) |
| `Program.cs`, `Contratos.cs` | Configuração, login por cookie, limite de requisições, DTOs |

## Mapa do frontend

`src/App.tsx` (menu e rotas) · `src/paginas/` (Painel, Dieta, Refeicao, Glicemia, Historico, Prescricao, Relatorio,
Conta, Mais, Entrada) · `src/componentes/` (Glicemias, Graficos, Lembretes, NovoAlimento, Base...) · `src/api.ts`
(chamadas à API) · `src/estilo.css` (tema claro/escuro).

## O que é específico de diabetes (candidato a mudar ou sair)

Arquivos que mencionam glicemia, glicose, insulina ou diabetes:

**Backend**
- `Dominio/Entidades.cs`: `SituacaoGlicemia`, `RegistroGlicemia`, `LembreteInsulina`, `ConfirmacaoLembrete`; em `Prescricao`: `GlicemiaMin`, `GlicemiaMax`
- `Dominio/Regras.cs`: `ClassificarGlicemia`
- `Endpoints/EndpointsRegistros.cs`: grupo `/glicemias` (CRUD)
- `Endpoints/EndpointsPrescricao.cs`: validação da faixa de glicemia, `/lembretes` (insulina)
- `Servicos/ServicoDia.cs`: glicemias dentro do dia, histórico e relatório
- `Servicos/IA/ServicoIAClaude.cs` e `PrescricaoLida.cs`: o prompt e o schema de leitura de prescrição falam de "pessoa com diabetes", `glicemiaMin/Max` e horários de insulina
- `Contratos.cs`, `Dados/BancoDeDados.cs`: DTOs e mapeamento das tabelas acima

**Frontend**
- Telas/componentes: `paginas/Glicemia.tsx`, `componentes/Glicemias.tsx`, `componentes/Lembretes.tsx`
- Menção em: `App.tsx` (item "Glicemia" do menu), `Painel.tsx`, `Prescricao.tsx`, `Historico.tsx`, `Relatorio.tsx`, `Conta.tsx`, `Mais.tsx`, `Entrada.tsx`, `Graficos.tsx`, `api.ts`, `estilo.css`

**Outros**: `README.md` e texto de aviso `Textos.NaoSubstituiOrientacao` (aviso de que o site não calcula nem sugere dose de insulina).

## O que já serve para uma dieta geral

- Contas de usuário, login por cookie, consentimento, plano gratuito/premium, limite diário de uso da IA
- Registro de refeições por alimento e quantidade, com carbo, proteína e gordura
- Metas por refeição (nome, horário, limite de carbo, meta de proteína) e porções de exemplo que cabem na meta
- Alimentos criados pelo usuário, leitura de código de barras, base de alimentos
- Registro por descrição ou foto com IA, com confirmação do usuário antes de salvar
- Tempo máximo sem comer (jejum), histórico, relatório, tema claro/escuro, Windows `.exe`, deploy

## Sugestão de caminho para a versão geral

1. Trocar a "prescrição do médico" por **metas da dieta** (calorias, carbo, proteína, gordura), com o conceito de limite de carbo deixando de ser o único eixo. Hoje o único limite obrigatório é `LimiteCarboDia`.
2. Acrescentar **calorias** ao `Alimento` (hoje só há carbo, proteína, gordura) e ao total por refeição e por dia.
3. Remover glicemia e lembretes de insulina (backend, telas, menu, relatório). Se quiser manter algum lembrete, generalizar para "lembrete de refeição/água/medicação".
4. Reescrever o prompt de leitura de prescrição (`ServicoIAClaude.cs`) para ler plano alimentar de nutricionista, sem glicemia nem insulina.
5. Revisar os textos e avisos legais (hoje falam de orientação médica e insulina).
6. O banco SQLite é criado a partir do modelo; ao remover tabelas, confira `Dados/BancoDeDados.cs` e se há migrações ou criação automática. Dados antigos de teste podem ser descartados.

## Pontos de atenção

- O build do frontend precisa rodar antes de `dotnet run` para o site aparecer (`npm --prefix frontend run build`).
- Em hospedagem gratuita o SQLite é apagado a cada reinício; use disco persistente (`Dados__Pasta`).
- A chave da IA fica em `IA__ChaveApi` (variável de ambiente), nunca no repositório.
- No Windows, mantenha o projeto em caminho curto por causa do limite de 260 caracteres.
