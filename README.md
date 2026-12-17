# TatuFit

Diário de alimentação e treino para uso pessoal e entre amigos. O aplicativo nasceu como DoceControle. A versão atual roda localmente e não está publicada para terceiros.

**O TatuFit é uma ferramenta de acompanhamento alimentar e não substitui a orientação de um nutricionista ou médico.** Os dados de gasto e consumo são aproximados.

## Por onde começar

- **Para continuar em outro chat**, abra [CONTINUIDADE.md](CONTINUIDADE.md). O arquivo distingue o que já funciona das decisões sobre as próximas etapas.
- **Para entender o código**, consulte o [mapa técnico e o modelo de dados](REFERENCIA.md), o [catálogo da API](docs/API.md) e as [regras de negócio](docs/REGRAS.md).
- **Para conferir uma entrega**, veja o [histórico de alterações](docs/HISTORICO.md) e o [roteiro de validação](docs/VALIDACAO.md).

## Abrir no Windows

Na pasta já compilada, abra [Iniciar-TatuFit.cmd](Iniciar-TatuFit.cmd), o único iniciador. Ele pergunta a chave da Groq: cole-a para [ativar a IA](#ativar-a-groqcloud) ou pressione Enter com o campo vazio para usar o site sem IA. O navegador abre sozinho. Mantenha a janela aberta. Abra apenas uma janela por vez: se a porta 5187 estiver ocupada, uma segunda instância usa a próxima porta livre e o mesmo banco, o que costuma confundir. Para encerrar a instância, pressione Ctrl+C na janela correspondente.

Ao extrair o ZIP em outra pasta, primeiro siga os três comandos de preparação em [Executar localmente](#executar-localmente). O ZIP contém o código e a documentação, sem banco, credenciais nem arquivos compilados.

## Montar um treino

1. Abra [Treinos](http://localhost:5187/treinos) e escolha **Criar ficha**. A biblioteca reúne [304 movimentos](docs/EXERCICIOS.md). Busque por nome e combine os filtros de grupo muscular e equipamento. Cada página exibe até 12 opções. Toque no desenho para comparar duas posições. **Ver vídeo** abre um vídeo específico nos 16 exercícios originais. **Buscar vídeo** abre a pesquisa do YouTube nos outros 288.
2. Adicione os exercícios, organize a ordem, ajuste séries, repetições e carga opcional em kg. Dê um nome e clique em **Salvar ficha**.
3. Clique em **Iniciar treino**. Ajuste os valores realizados e marque cada série. Para sair e voltar, use **Continuar depois** e **Retomar**. Só as séries marcadas ficam salvas.
4. Em **Finalizar treino**, confira a duração, que inclui o tempo fora da tela. Ajuste se necessário. Escolha a estimativa ou informe o gasto ativo do relógio. Clique em **Concluir e registrar** e confira o **Diário**. A sessão entra no cálculo do dia uma vez. Evite registrar a mesma atividade manualmente.

## Testar o ciclo do dia

1. Faça login ou crie uma conta. O tratamento de dados de saúde exige consentimento. A IA é opcional.
2. Em [Metas](http://localhost:5187/metas), defina a meta base em kcal antes do treino. Escolha quanto do gasto ativo entra na meta, de 0 a 100%. Em branco, o ajuste fica desativado. Salve. Você também pode manter apenas o limite de carboidratos. A meta de proteína é opcional.
3. Em [Treinos](http://localhost:5187/treinos), clique em **+ Atividade** para registrar sem ficha. Escolha a atividade, intensidade, data, hora e duração. Para estimar, informe o peso em kg. Para usar um relógio, escolha **Informar o valor** e use as calorias ativas. Outra atividade exige um valor informado.
4. Confira o cálculo em **Hoje** ou **Alimentação**. Em um teste com base de 2.000 kcal, ajuste de 50% e treino de 300 kcal ativas, a meta final é 2.150 kcal. Edite ou exclua o treino e confira o recálculo. Esses números são exemplos de teste.
5. Em **Hoje**, clique em **+ Refeição**. Confira consumo e saldo. **Histórico** permite consultar outros dias e abrir o relatório para imprimir ou salvar em PDF. O avatar abre as opções de conta e saída.
6. Para importar metas, abra **Importar plano alimentar com IA** em Metas, confirme cada envio e revise as informações antes de salvar. A porcentagem de treino é sempre escolhida por você.

## Executar localmente

Use o SDK .NET 10 e Node.js com npm. Para o PDF.js use Node 22.13 ou mais recente da linha 22, ou Node 24 ou superior. O ambiente validado usou Node 24. Execute os comandos na pasta que contém `DoceControle.slnx`.

```powershell
npm --prefix frontend ci
npm --prefix frontend run build
dotnet build
dotnet run --project backend/DoceControle.Api
```

Abra [o site local](http://localhost:5187). O build do Vite gera `backend/DoceControle.Api/wwwroot`. Se só a API responder, confira o build do frontend. Para recarga automática, mantenha a API na porta 5187 e execute `npm --prefix frontend run dev` em outro terminal. Abra [o Vite](http://localhost:5173), que encaminha `/api` para a API local.

Para executar os testes após compilar, rode `dotnet run --no-build --project backend/DoceControle.Tests` e `node --test testes/etapa1.test.mjs`. Eles usam apenas dados fictícios, SQLite temporário e um servidor local que simula a GroqCloud.

### Ativar a GroqCloud

A IA roda na nuvem, com [Qwen 3.8 27B](https://console.groq.com/docs/model/qwen/qwen3.8-27b). É um modelo em prévia, sujeito a mudanças. O [plano gratuito](https://console.groq.com/docs/rate-limits) tem limites por minuto e dia compartilhados entre todos os usuários do servidor. Não existe troca automática para outro serviço. O TatuFit não escolhe o plano de cobrança da sua organização.

1. No [console da Groq](https://console.groq.com/keys), use uma organização no plano gratuito. Antes de testar, confira [as opções de privacidade](https://console.groq.com/docs/your-data) e habilite **Zero Data Retention** nos controles de dados. A cota interna do TatuFit é independente dos limites da Groq.
2. Feche a janela do TatuFit, se houver uma aberta. Na pasta compilada, abra [Iniciar-TatuFit.cmd](Iniciar-TatuFit.cmd) com dois cliques. Na linha **Chave da Groq (Enter = sem IA)**, use Ctrl+V e pressione Enter. Aparecem asteriscos. O programa testa uma refeição fictícia de 100 g de arroz branco cozido. Isso usa uma solicitação da cota do provedor, sem ler o seu diário nem consumir a cota de uma conta do TatuFit. A chave digitada vale enquanto esta instância estiver aberta. Não a envie pelo chat.
3. Se o teste passar, o navegador abre automaticamente. Mantenha a janela aberta. Para trocar a chave ou desligar a IA, feche a janela e abra o iniciador de novo. Em **Conta → Uso de inteligência artificial**, leia as informações e autorize se concordar. Em **+ Refeição → Descrever**, confira uma sugestão antes de salvar. Se houver falha, confira conexão, chave, modelo disponível e cota. A API também pode receber `GROQ_API_KEY` diretamente pelo ambiente do servidor. Nunca configure a chave no frontend.
4. Em **Metas → Importar plano alimentar com IA**, escolha uma foto ou PDF de até 4 MB. Para PDFs com mais de três páginas, indique até três, separadas por vírgulas. O PDF.js converte as páginas em imagens no navegador. Confirme antes de cada envio e confira o resultado. Envie menos páginas se exceder a cota por minuto.

### Dados e configuração

O arquivo SQLite padrão fica em `%LOCALAPPDATA%\DoceControle\dieta\dieta.db` no Windows. As chaves de proteção da sessão ficam no subdiretório `chaves` ao lado do banco. O sistema cria o esquema e carrega o catálogo de alimentos na primeira execução. A instalação da Etapa 1 é atualizada no lugar. O nome técnico DoceControle continua na solução, no executável e nas pastas para preservar a compatibilidade. A base clínica anterior à Etapa 1 é separada.

Configure segredos **somente por variáveis de ambiente**. Nunca inclua valores reais no Git, em documentos, mensagens de erro ou exemplos. Reinicie a API depois de configurar o ambiente.

| Variável | Uso |
|---|---|
| `Dados__Pasta` | Diretório base alternativo. A aplicação acrescenta `dieta` para separar banco e chaves desta versão. |
| `ConnectionStrings__Padrao` | Substituição opcional da conexão SQLite. Se ausente, o programa monta a conexão a partir da pasta de dados. Use um banco vazio ou compatível e isole também as chaves. |
| `GROQ_API_KEY` | Exclusiva da API. Sem ela, o registro manual continua disponível. |
| `IA__Modelo` e `IA__TempoLimiteSegundos` | Modelo e tempo de espera configurados em `appsettings.json`. O tempo padrão configurado é 30 s. |
| `IA__LimiteDiarioGratuito` e `IA__LimiteDiarioPremium` | Padrão de cinco usos para o gratuito. Premium sem teto se o seu limite não for positivo. |
| `Sessao__MinutosInatividade` | Janela de sessão renovável, 60 minutos por padrão. Manter a aba aberta sem realizar requisições não renova a sessão. |
| `CodigoBarras__UrlBase` | Base de consulta de produtos, por padrão Open Food Facts. |
| `Hospedagem__Local` e `Hospedagem__AbrirNavegador` | Modo local e abertura automática do navegador. Na hospedagem ambos ficam desativados. |

### Integrações e privacidade

- Para identificar uma refeição, a GroqCloud recebe a descrição ou foto escolhida e os nomes e porções do catálogo, inclusive de alimentos pessoais. Fichas, treinos, nome e e-mail da conta não são anexados. Confira se o conteúdo enviado contém dados pessoais.
- A IA pode identificar refeições ou estimar dados de um alimento. Fotos de refeição e rótulo exigem o plano premium. A leitura de plano alimentar por foto ou PDF exige confirmação específica a cada envio, inclusive no plano gratuito.
- Os arquivos são processados em memória e enviados ao provedor externo após consentimento. O TatuFit não persiste os arquivos. O documento pode conter dados pessoais. A aplicação guarda o contador de uso e pode manter dados estruturados de sugestões de refeições. O usuário confere os valores antes de gravar uma refeição ou plano.
- O navegador lê o código de barras. Se o produto não estiver na base local, a API consulta o [Open Food Facts](https://world.openfoodfacts.org) pelo número. Confira os dados colaborativos com o rótulo.

## Publicação e Windows

A API usa `Dockerfile` e `render.yaml`. No Render, configure o serviço a partir do repositório e informe as variáveis de ambiente no serviço. A verificação de disponibilidade usa `/saude`. O Dockerfile usa `/var/data` como pasta base. O SQLite e as chaves só sobrevivem à recriação do serviço quando a pasta está em armazenamento persistente. Não use dados reais em uma instância descartável.

Na Vercel, use `frontend` como diretório raiz. Confira o destino de `/api` em `frontend/vercel.json` antes de publicar. O arquivo direciona a API ao Render e as rotas da interface ao `index.html`. Publique as versões compatíveis de API e site juntas. Use HTTPS fora do ambiente de desenvolvimento.

No Windows, `.\publicar.ps1` gera `dist\DoceControle\DoceControle.exe` e recria a pasta de saída. O parâmetro `-Atalho` cria um atalho na Área de Trabalho. Trata-se de uma versão local de teste, sem assinatura digital. Se encontrar erros de comprimento de caminho, use um caminho mais curto.

## Limitações e créditos

- O perfil para estimar automaticamente a meta base e a troca do SQLite pelo MongoDB ainda estão pendentes. A disponibilidade comercial do nome TatuFit não foi verificada. A ilustração e o símbolo do site ficam em frontend/public. O ícone do executável Windows ainda é o anterior.

- O catálogo inicial tem 91 alimentos com valores aproximados, inspirados na TACO. A base e os textos de saúde ainda precisam de revisão profissional.
- O pagamento é simulado. A leitura da IA foi validada com respostas simuladas. A validação com o provedor real, imagens de produtos reais e uma publicação em nuvem continua pendente.
- O SQLite usa `EnsureCreated`. Mudanças de esquema exigem tratamento explícito. Esta versão adiciona colunas e as tabelas de treinos, fichas e sessões na base da Etapa 1. Não aponte para o esquema clínico original.
- PDF.js da Mozilla sob Apache 2.0. Ícones do Google Material Symbols via `@material-symbols/svg-400`, licença Apache 2.0. Catálogo externo Open Food Facts sob ODbL. Leitura por `barcode-detector` e `zxing-wasm`, licença MIT.
