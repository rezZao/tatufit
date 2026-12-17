# DoceControle

Projeto de TCC para acompanhar a alimentação. O usuário define metas, organiza horários, registra refeições e compara o consumo com o plano vigente em cada dia.

**O DoceControle é uma ferramenta de acompanhamento alimentar e não substitui a orientação de um nutricionista ou médico.**

## Por onde começar

- **Para continuar em outro chat**, abra [CONTINUIDADE.md](CONTINUIDADE.md). O arquivo distingue o que já funciona das decisões sobre as próximas etapas.
- **Para entender o código**, consulte o [mapa técnico e o modelo de dados](REFERENCIA.md), o [catálogo da API](docs/API.md) e as [regras do TCC](docs/REGRAS.md).
- **Para conferir uma entrega**, veja o [histórico de alterações](docs/HISTORICO.md) e o [roteiro de validação](docs/VALIDACAO.md).

## Versão atual · Etapa 1

1. Crie uma conta. O consentimento para tratar os dados necessários ao funcionamento do diário é obrigatório. O uso de IA é opcional.
2. Em **Mais → Metas da dieta**, informe o limite diário de carboidratos. Se quiser, inclua uma meta de proteínas e o intervalo máximo sem comer. Ajuste de uma a dez refeições e salve. Para usar uma foto ou PDF, abra **Importar plano alimentar com IA** e revise os campos antes de salvar. Valores diários ausentes no documento mantêm o que já estava no formulário.
3. Em **Dieta**, confira a divisão por refeição e os exemplos de porções. Em **Registrar**, inclua um alimento e sua quantidade em gramas. O registro manual funciona mesmo sem metas ou IA.
4. Em **Hoje**, confira os totais de carboidratos, proteínas e gorduras. Consulte dias anteriores em **Mais → Histórico**. Em **Relatório para a consulta**, use o diálogo de impressão do navegador para imprimir ou salvar em PDF.

Nesta etapa, o plano ainda exige o limite de carboidratos. A meta calórica manual ou calculada e a possibilidade de deixar o carboidrato sem limite pertencem à Etapa 2. Treinos e MongoDB vêm depois.

## Executar localmente

Use o SDK .NET 10 e Node.js com npm. A versão do Vite no projeto aceita Node 20.19 a 20.x ou 22.12 em diante. O ambiente validado usou Node 24. Execute os comandos na pasta que contém `DoceControle.slnx`.

```powershell
npm --prefix frontend ci
npm --prefix frontend run build
dotnet build
dotnet run --project backend/DoceControle.Api
```

Abra [o site local](http://localhost:5187). O build do Vite gera `backend/DoceControle.Api/wwwroot`. Se só a API responder, confira o build do frontend. Para recarga automática, mantenha a API na porta 5187 e execute `npm --prefix frontend run dev` em outro terminal. Abra [o Vite](http://localhost:5173), que encaminha `/api` para a API local.

Para executar os testes após compilar, rode `node --test testes/etapa1.test.mjs`. Eles usam apenas dados fictícios, SQLite temporário e um servidor local que simula a Anthropic.

### Dados e configuração

O arquivo SQLite padrão fica em `%LOCALAPPDATA%\DoceControle\dieta\dieta.db` no Windows. As chaves de proteção da sessão ficam no subdiretório `chaves` ao lado do banco. O sistema cria o esquema e carrega o catálogo de alimentos na primeira execução. A pasta da versão anterior permanece intacta. Crie uma conta de teste nova.

Configure segredos **somente por variáveis de ambiente**. Nunca inclua valores reais no Git, em documentos, mensagens de erro ou exemplos. Reinicie a API depois de configurar o ambiente.

| Variável | Uso |
|---|---|
| `Dados__Pasta` | Diretório base alternativo. A aplicação acrescenta `dieta` para separar banco e chaves desta versão. |
| `ConnectionStrings__Padrao` | Substituição opcional da conexão SQLite. Se ausente, o programa monta a conexão a partir da pasta de dados. Use um banco vazio ou compatível e isole também as chaves. |
| `IA__ChaveApi` ou `ANTHROPIC_API_KEY` | A primeira tem prioridade. Sem ambas, somente os recursos de IA ficam desativados. |
| `IA__Modelo` e `IA__TempoLimiteSegundos` | Modelo e tempo de espera configurados em `appsettings.json`. O tempo padrão configurado é 30 s. |
| `IA__LimiteDiarioGratuito` e `IA__LimiteDiarioPremium` | Padrão de cinco usos para o gratuito. Premium sem teto se o seu limite não for positivo. |
| `Sessao__MinutosInatividade` | Janela de sessão renovável, 60 minutos por padrão. A consulta periódica de jejum gera atividade enquanto a página está aberta. |
| `CodigoBarras__UrlBase` | Base de consulta de produtos, por padrão Open Food Facts. |
| `Hospedagem__Local` e `Hospedagem__AbrirNavegador` | Modo local e abertura automática do navegador. Na hospedagem ambos ficam desativados. |

### Integrações e privacidade

- A IA pode identificar refeições ou estimar dados de um alimento. Fotos de refeição e rótulo exigem o plano premium. A leitura de plano alimentar por foto ou PDF exige confirmação específica a cada envio, inclusive no plano gratuito.
- Os arquivos são processados em memória e enviados ao provedor externo após consentimento. O DoceControle não persiste os arquivos. O documento pode conter dados pessoais. A aplicação guarda o contador de uso e pode manter dados estruturados de sugestões de refeições. O usuário confere os valores antes de gravar uma refeição ou plano.
- O navegador lê o código de barras. Se o produto não estiver na base local, a API consulta o [Open Food Facts](https://world.openfoodfacts.org) pelo número. Confira os dados colaborativos com o rótulo.

## Publicação e Windows

A API usa `Dockerfile` e `render.yaml`. No Render, configure o serviço a partir do repositório e informe as variáveis de ambiente no serviço. A verificação de disponibilidade usa `/saude`. O Dockerfile usa `/var/data` como pasta base. O SQLite e as chaves só sobrevivem à recriação do serviço quando a pasta está em armazenamento persistente. Não use dados reais em uma instância descartável.

Na Vercel, use `frontend` como diretório raiz. Confira o destino de `/api` em `frontend/vercel.json` antes de publicar. O arquivo direciona a API ao Render e as rotas da interface ao `index.html`. Publique as versões compatíveis de API e site juntas. Use HTTPS fora do ambiente de desenvolvimento.

No Windows, `.\publicar.ps1` gera `dist\DoceControle\DoceControle.exe` e recria a pasta de saída. O parâmetro `-Atalho` cria um atalho na Área de Trabalho. Trata-se de uma versão local de teste, sem assinatura digital. Se encontrar erros de comprimento de caminho, use um caminho mais curto.

## Limitações e créditos

- O catálogo inicial tem 91 alimentos com valores aproximados, inspirados na TACO. A base e os textos de saúde ainda precisam de revisão profissional.
- O pagamento é simulado. A leitura da IA foi validada com respostas simuladas. A validação com o provedor real, imagens de produtos reais e uma publicação em nuvem continua pendente.
- O SQLite usa `EnsureCreated`. Mudanças de esquema exigem tratamento explícito. Não reutilize o banco da versão anterior.
- Ícones do Google Material Symbols via `@material-symbols/svg-400`, licença Apache 2.0. Catálogo externo Open Food Facts sob ODbL. Leitura por `barcode-detector` e `zxing-wasm`, licença MIT.
