# TatuFit

Diário de alimentação e treino para uso pessoal e entre amigos. O aplicativo nasceu como DoceControle. Estas instruções descrevem a versão local.

**O TatuFit é uma ferramenta de acompanhamento alimentar e não substitui a orientação de um nutricionista ou médico.** Os dados de gasto e consumo são aproximados.

## Por onde começar

- **Para continuar em outro chat**, abra [CONTINUIDADE.md](CONTINUIDADE.md). O arquivo distingue o que já funciona das decisões sobre as próximas etapas.
- **Para entender o código**, consulte o [mapa técnico e o modelo de dados](REFERENCIA.md), o [catálogo da API](docs/API.md) e as [regras de negócio](docs/REGRAS.md).
- **Para conferir uma entrega**, veja o [histórico de alterações](docs/HISTORICO.md) e o [roteiro de validação](docs/VALIDACAO.md).

## Acompanhar nutrientes

Em **Metas → Montar metas com um quiz**, responda às perguntas, escolha **Usar no formulário**, revise os valores e salve. Também é possível preencher as metas manualmente. O treino ajusta as calorias conforme a porcentagem escolhida. As referências em gramas permanecem fixas.

Para planejar uma perda, selecione **Perder peso** ou **Perder gordura e preservar massa muscular**. Escolha o ritmo, marque **Definir meta de peso**, informe os quilos a perder e escolha a **Data da meta** no calendário. A própria pergunta confere a quantidade e a data e mostra o peso desejado e o ritmo. Se o corte pedido for maior que o escolhido, use o botão com a data sugerida ou mantenha a sua. Na pergunta seguinte, cada distribuição mostra os gramas previstos ou o motivo de não caber. Se a escolhida não couber, use **Usar Equilibrada e manter a data** ou outra opção compatível. O resultado é uma estimativa e não garante a perda até aquela data.

Em **Ajustar distribuição**, use gramas ou porcentagens e confira o recálculo antes de aplicar. A estratégia personalizada abre esse controle automaticamente. No resultado, **Trocar estratégia** e **Rever ritmo e prazo** voltam à pergunta correspondente. Quando o quiz não gera sugestão, ele explica o motivo. Depois de salvar, **Hoje** e **Metas** mostram a quantidade a perder, o ritmo e o prazo. A contagem acompanha o tempo restante. Não há registro automático de pesagens. Para retirar o prazo, selecione **Remover meta de peso** e salve.

Em **Hoje** ou **Alimentação**, selecione um círculo para ver a contribuição de cada alimento. Carboidratos e gorduras têm limites. Proteínas e fibras têm metas. Ao cadastrar um alimento, deixe as fibras em branco se faltarem no rótulo. Use zero somente quando for conhecido. Veja as [fontes e regras do cálculo](docs/REGRAS.md#quiz-de-metas).

## Abrir no Windows

Antes da primeira abertura, [conecte o MongoDB](#conectar-o-mongodb). Na pasta já compilada, abra [Iniciar-TatuFit.cmd](Iniciar-TatuFit.cmd), o único iniciador. Ele pergunta a chave da Groq: cole-a para [ativar a IA](#ativar-a-groqcloud) ou pressione Enter com o campo vazio para usar o site sem IA. O navegador abre sozinho. Mantenha a janela aberta. Abra apenas uma janela por vez: se a porta 5187 estiver ocupada, uma segunda instância usa a próxima porta livre e o mesmo banco, o que costuma confundir. Para encerrar a instância, pressione Ctrl+C na janela correspondente.

Ao extrair o ZIP em outra pasta, primeiro siga os três comandos de preparação em [Executar localmente](#executar-localmente). O ZIP contém o código e a documentação, sem banco, credenciais nem arquivos compilados.

## Conectar o MongoDB

Os dados ficam no [MongoDB Atlas](https://www.mongodb.com/products/platform/atlas-database), no plano gratuito (M0). O mesmo banco atende ao uso neste computador e ao site publicado.

1. No Atlas, crie um projeto e um cluster **M0**. Em **Database Access**, crie um usuário só para o TatuFit, com senha forte e permissão de leitura e escrita. Em **Network Access**, use **Add Current IP Address** para liberar este computador.
2. Em **Connect → Drivers**, copie o endereço que começa com `mongodb+srv://` e troque `<db_password>` pela senha do usuário. Esse endereço é um segredo: não o envie pelo chat nem o coloque no Git ou em documentos.
3. Guarde o endereço uma vez como variável do seu usuário do Windows. No PowerShell, rode o comando abaixo, cole o endereço e pressione Enter. Depois, feche e abra de novo os terminais e o iniciador.

```powershell
[Environment]::SetEnvironmentVariable('Mongo__ConexaoUrl', (Read-Host 'Cole a conexão do Atlas'), 'User')
```

O banco se chama `tatufit`. Para usar outro nome, defina `Mongo__NomeBanco`. Sem a variável, o iniciador avisa e não abre o site.

### Trazer os dados do SQLite (uma vez)

Faça a importação **antes** de criar contas no MongoDB. Feche o TatuFit. Num terminal aberto depois do passo 3, na pasta que contém `DoceControle.slnx`, compile e importe:

```powershell
dotnet build
```

```powershell
dotnet backend\DoceControle.Api\bin\Debug\net10.0\DoceControle.dll --importar-sqlite
```

O importador lê `%LOCALAPPDATA%\DoceControle\dieta\dieta.db` somente para leitura. Para outro arquivo, informe o caminho depois de `--importar-sqlite`. Ele copia contas, metas, alimentos, refeições, treinos, fichas, sessões, sugestões e o uso da IA, com os mesmos IDs, e confere as contagens. Também copia as chaves de login da pasta `chaves`, então quem estava conectado continua conectado. O arquivo SQLite fica no lugar como backup. O importador recusa um banco que já tenha contas. Se ele parar no meio, apague o banco `tatufit` no Atlas (**Browse Collections**) e repita.

## Montar um treino

1. Abra [Treinos](http://localhost:5187/treinos) e escolha **Criar ficha**. A biblioteca reúne [304 movimentos](docs/EXERCICIOS.md). Busque por nome e combine os filtros de grupo muscular e equipamento. Cada página exibe até 12 opções. Toque no desenho para comparar duas posições. Em 273 exercícios, **Ver vídeo** carrega o player do YouTube sobre a ficha. Dê play e use a tela cheia se quiser. Feche pelo X ou pela tecla Esc para voltar ao treino. Se o vídeo não carregar, escolha **Abrir no YouTube**. Os outros 31 exercícios têm **Buscar vídeo**, que abre a pesquisa em outra aba.
2. Adicione os exercícios, organize a ordem, ajuste séries, repetições e carga opcional em kg. Dê um nome e clique em **Salvar ficha**.
3. Clique em **Iniciar treino**. Ajuste os valores realizados e marque cada série. Para sair e voltar, use **Continuar depois** e **Retomar**. Só as séries marcadas ficam salvas.
4. Em **Finalizar treino**, confira a duração, que inclui o tempo fora da tela. Ajuste se necessário. Escolha a estimativa ou informe o gasto ativo do relógio. Clique em **Concluir e registrar** e confira o **Diário**. A sessão entra no cálculo do dia uma vez. Evite registrar a mesma atividade manualmente.

## Testar o ciclo do dia

1. Faça login ou crie uma conta. O cadastro é só para maiores de 18 anos, a senha tem pelo menos 12 caracteres e o tratamento de dados de saúde exige consentimento. A IA é opcional.
2. Em [Metas](http://localhost:5187/metas), defina a meta base em kcal antes do treino. Escolha quanto do gasto ativo entra na meta, de 0 a 100%. Em branco, o ajuste fica desativado. Salve. Você também pode manter apenas o limite de carboidratos. A meta de proteína é opcional.
3. Em [Treinos](http://localhost:5187/treinos), clique em **+ Atividade** para registrar sem ficha. Escolha a atividade, intensidade, data, hora e duração. Para estimar, informe o peso em kg. Para usar um relógio, escolha **Informar o valor** e use as calorias ativas. Outra atividade exige um valor informado.
4. Confira o cálculo em **Hoje** ou **Alimentação**. Em um teste com base de 2.000 kcal, ajuste de 50% e treino de 300 kcal ativas, a meta final é 2.150 kcal. Edite ou exclua o treino e confira o recálculo. Esses números são exemplos de teste.
5. Em **Hoje**, clique em **+ Refeição**. Confira consumo e saldo. **Histórico** permite consultar outros dias e abrir o relatório para imprimir ou salvar em PDF. O avatar abre as opções de conta e saída.
6. Para importar metas, abra **Importar plano alimentar com IA** em Metas, confirme cada envio e revise as informações antes de salvar. A porcentagem de treino é sempre escolhida por você.

### Corrigir uma estimativa antes de registrar

Use **Câmera** para tirar a foto ou **Galeria** para escolher uma imagem. Em celulares compatíveis, o TatuFit pede a câmera traseira. No computador, permita o acesso à webcam quando o navegador solicitar. Confira a prévia e toque em **Enviar** ou **Responder**. Para substituir a foto, escolha uma das duas opções de novo. Se cancelar, a foto anterior continua anexada.

Em **+ Refeição → Chat com IA**, escreva o que comeu, anexe uma foto ou combine os dois. A foto exige Premium. Confira a lista numerada e responda, por exemplo, “Era tilápia no lugar do frango”, “O item 2 tinha 80 g” ou “Também tomei um suco”. Cada análise bem-sucedida usa uma unidade da cota. O histórico da conversa só fica na tela durante a revisão.

Use **Adicionar à refeição** quando a estimativa estiver certa. Só então cada item entra na lista editável e nos totais. Confira as porções e use **Confirmar e gravar**. Para acrescentar algo manualmente, abra **Banco de alimentos**. Em **Criar alimento → Chat com IA**, confira a estimativa por 100 g, responda se necessário e escolha **Revisar antes de salvar**. O cadastro só acontece com **Salvar alimento**. Alimentos novos estimados no prato também podem ser cadastrados ao gravar a refeição.

## Executar localmente

Use o SDK .NET 10 e Node.js com npm. Para o PDF.js use Node 22.13 ou mais recente da linha 22, ou Node 24 ou superior. O ambiente validado usou Node 24. Execute os comandos na pasta que contém `DoceControle.slnx`.

```powershell
npm --prefix frontend ci
npm --prefix frontend run build
dotnet build
dotnet run --project backend/DoceControle.Api
```

Abra [o site local](http://localhost:5187). O build do Vite gera `backend/DoceControle.Api/wwwroot`. Se só a API responder, confira o build do frontend. Para recarga automática, mantenha a API na porta 5187 e execute `npm --prefix frontend run dev` em outro terminal. Abra [o Vite](http://localhost:5173), que encaminha `/api` para a API local.

Para executar os testes após compilar, rode `node --test testes/quiz-metas.test.mjs testes/camera.test.mjs` (quiz e câmera simulada, sem banco), `node --test testes/etapa1.test.mjs` e depois `dotnet run --no-build --project backend/DoceControle.Tests`. Eles usam apenas dados fictícios e um servidor local que simula a GroqCloud. Com `Mongo__ConexaoUrl` no ambiente, criam bancos descartáveis `tatufit_teste_*` no mesmo cluster e os apagam ao final, sem tocar no banco `tatufit`. Sem a variável, rodam só as verificações que não usam banco. Execute as duas suítes de integração em sequência porque os testes em C# apagam os bancos de teste que encontram.

### Ativar a GroqCloud

A IA roda na nuvem, com [Qwen 3.8 27B](https://console.groq.com/docs/model/qwen/qwen3.8-27b). É um modelo em prévia, sujeito a mudanças. O [plano gratuito](https://console.groq.com/docs/rate-limits) tem limites por minuto e dia compartilhados entre todos os usuários do servidor. Não existe troca automática para outro serviço. O TatuFit não escolhe o plano de cobrança da sua organização.

1. No [console da Groq](https://console.groq.com/keys), use uma organização no plano gratuito. Antes de testar, confira [as opções de privacidade](https://console.groq.com/docs/your-data) e habilite **Zero Data Retention** nos controles de dados. A cota interna do TatuFit é independente dos limites da Groq.
2. Feche a janela do TatuFit, se houver uma aberta. Na pasta compilada, abra [Iniciar-TatuFit.cmd](Iniciar-TatuFit.cmd) com dois cliques. Na linha **Chave da Groq (Enter = sem IA)**, use Ctrl+V e pressione Enter. Aparecem asteriscos. O programa testa uma refeição fictícia de 100 g de arroz branco cozido. Isso usa uma solicitação da cota do provedor, sem ler o seu diário nem consumir a cota de uma conta do TatuFit. A chave digitada vale enquanto esta instância estiver aberta. Não a envie pelo chat.
3. Se o teste passar, o navegador abre automaticamente. Mantenha a janela aberta. Para trocar a chave ou desligar a IA, feche a janela e abra o iniciador de novo. Em **Conta → Uso de inteligência artificial**, leia as informações e autorize se concordar. Em **+ Refeição → Descrever**, confira uma sugestão antes de salvar. Se houver falha, confira conexão, chave, modelo disponível e cota. A API também pode receber `GROQ_API_KEY` diretamente pelo ambiente do servidor. Nunca configure a chave no frontend.
4. Em **Metas → Importar plano alimentar com IA**, escolha uma foto ou PDF de até 4 MB. Para PDFs com mais de três páginas, indique até três, separadas por vírgulas. O PDF.js converte as páginas em imagens no navegador. Confirme antes de cada envio e confira o resultado. Envie menos páginas se exceder a cota por minuto.

### Dados e configuração

Os dados ficam no MongoDB, no banco `tatufit`. As chaves de proteção do cookie de login ficam na coleção `chavesSessao`, então a sessão sobrevive a reinícios da hospedagem. Na primeira execução, o sistema cria os índices e carrega o catálogo de alimentos. O antigo arquivo SQLite (`%LOCALAPPDATA%\DoceControle\dieta\dieta.db`) não é mais usado pelo site e serve apenas para a [importação única](#trazer-os-dados-do-sqlite-uma-vez) e como backup. O nome técnico DoceControle continua na solução, no executável e nas pastas para preservar a compatibilidade.

Configure segredos **somente por variáveis de ambiente**. Nunca inclua valores reais no Git, em documentos, mensagens de erro ou exemplos. Reinicie a API depois de configurar o ambiente.

| Variável | Uso |
|---|---|
| `Mongo__ConexaoUrl` | Obrigatória. Endereço `mongodb+srv://` do Atlas, com usuário e senha. Secreta. |
| `Mongo__NomeBanco` | Nome do banco, `tatufit` por padrão. |
| `Dados__Pasta` | Pasta base do SQLite anterior, usada só pela importação. A aplicação acrescenta `dieta`. |
| `GROQ_API_KEY` | Exclusiva da API. Sem ela, o registro manual continua disponível. |
| `IA__Modelo` e `IA__TempoLimiteSegundos` | Modelo e tempo de espera configurados em `appsettings.json`. O tempo padrão configurado é 30 s. |
| `IA__LimiteDiarioGratuito` e `IA__LimiteDiarioPremium` | Padrão de cinco usos para o gratuito. Premium sem teto se o seu limite não for positivo. |
| `Sessao__MinutosInatividade` | Janela de sessão renovável, 60 minutos por padrão. Manter a aba aberta sem realizar requisições não renova a sessão. |
| `CodigoBarras__UrlBase` | Base de consulta de produtos, por padrão Open Food Facts. |
| `Hospedagem__Local` e `Hospedagem__AbrirNavegador` | Modo local e abertura automática do navegador. Na hospedagem ambos ficam desativados. |
| `Seguranca__TentativasLogin` e `Seguranca__MinutosBloqueioLogin` | Senhas erradas seguidas que bloqueiam o e-mail e a duração do bloqueio. Padrão de 8 tentativas e 15 minutos. |
| `Seguranca__RequisicoesPorMinuto` | Teto de pedidos à API por endereço, 600 por minuto por padrão. |

### Integrações e privacidade

- Para identificar uma refeição, a GroqCloud recebe o texto e a foto que você enviar e os nomes e porções do catálogo, inclusive de alimentos pessoais. Ao responder, recebe também a estimativa em revisão. Fotos e mensagens anteriores não são reenviadas. Fichas, treinos, nome e e-mail da conta não são anexados. Confira se o conteúdo enviado contém dados pessoais.
- A IA pode identificar refeições ou estimar dados de um alimento. Fotos de refeição e rótulo exigem o plano premium. A leitura de plano alimentar por foto ou PDF exige confirmação específica a cada envio, inclusive no plano gratuito.
- Os arquivos são processados em memória e enviados ao provedor externo após consentimento. O TatuFit não persiste os arquivos. O documento pode conter dados pessoais. A aplicação guarda o contador de uso e os itens das sugestões de refeição confirmadas até a exclusão da conta. O usuário confere os valores antes de gravar uma refeição ou plano.
- O navegador lê o código de barras. Se o produto não estiver na base local, a API consulta o [Open Food Facts](https://world.openfoodfacts.org) pelo número. Confira os dados colaborativos com o rótulo.
- A política de privacidade fica em `/privacidade` no próprio site. Na tela Conta, a pessoa baixa os seus dados em JSON e altera nome, e-mail e senha. "Sair" encerra o login em todos os aparelhos.
- A versão 2 da política explica o player opcional. Contas que aceitaram uma versão anterior precisam conferir os termos ao entrar. O navegador só se conecta ao player quando você escolhe **Ver vídeo**. As ilustrações funcionam sem o YouTube.
- O inventário de dados pessoais, os operadores, os direitos do titular, as proteções de segurança e as pendências da LGPD estão em [docs/LGPD.md](docs/LGPD.md).

## Publicação e Windows

A API usa `Dockerfile` e `render.yaml`. No Render, configure o serviço a partir do repositório e informe `Mongo__ConexaoUrl` e, se quiser IA, `GROQ_API_KEY` no painel do serviço. A verificação de disponibilidade usa `/saude`. Dados e chaves de login ficam no MongoDB, então o serviço não precisa de disco persistente. O serviço usa o plano pago `0.5c-512mb` (cerca de US$ 7/mês), definido no `render.yaml`, que não dorme sem uso. Com `plan: free`, o Blueprint do Render devolve a API ao plano gratuito. O Render não tem IP fixo só para o serviço: no Atlas, a liberação em **Network Access** precisa aceitar `0.0.0.0/0`, e a proteção passa a depender do usuário e da senha do banco.

Na Vercel, use `frontend` como diretório raiz. Confira o destino de `/api` em `frontend/vercel.json` antes de publicar. O arquivo direciona a API ao Render e as rotas da interface ao `index.html`. Publique as versões compatíveis de API e site juntas. Use HTTPS fora do ambiente de desenvolvimento.

No Windows, `.\publicar.ps1` gera `dist\DoceControle\DoceControle.exe` e recria a pasta de saída. O parâmetro `-Atalho` cria um atalho na Área de Trabalho. Trata-se de uma versão local de teste, sem assinatura digital. Se encontrar erros de comprimento de caminho, use um caminho mais curto.

## Limitações e créditos

- O perfil para estimar automaticamente a meta base ainda está pendente. A disponibilidade comercial do nome TatuFit não foi verificada. A ilustração e o símbolo do site ficam em frontend/public. O ícone do executável Windows ainda é o anterior.

- O catálogo inicial tem 91 alimentos com valores aproximados, inspirados na TACO. A base e os textos de saúde ainda precisam de revisão profissional.
- O pagamento é simulado. A leitura da IA foi validada com respostas simuladas. A validação com o provedor real, imagens de produtos reais e uma publicação em nuvem continua pendente.
- O MongoDB não exige esquema. Campos novos nas classes passam a valer em documentos novos; documentos antigos recebem o valor padrão da classe. Campos removidos são ignorados na leitura. Fichas, sessões, execuções de treino e itens de sugestões continuam guardados como texto JSON, como no SQLite.
- PDF.js da Mozilla sob Apache 2.0. Ícones do Google Material Symbols via `@material-symbols/svg-400`, licença Apache 2.0. Catálogo externo Open Food Facts sob ODbL. Leitura por `barcode-detector` e `zxing-wasm`, licença MIT.
