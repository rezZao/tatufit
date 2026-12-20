# Validação do TatuFit

## 20/12/2026 · Câmera e galeria

- `npm --prefix frontend run build`, `dotnet build -m:1` e `git diff --check` aprovados.
- `node --test testes/etapa1.test.mjs testes/quiz-metas.test.mjs testes/camera.test.mjs` aprovou 33 de 33. Os testes de câmera verificam vídeo sem áudio, preferência pela traseira e liberação das faixas ao fechar, cancelar durante a permissão ou falhar a reprodução. A API e a Vercel coincidem em `camera=(self)`, com microfone e localização bloqueados.
- `dotnet run --no-build --project backend/DoceControle.Tests` aprovou 11 verificações puras e 49 de integração com bancos descartáveis.
- No navegador local, com conta, câmera e respostas simuladas, a captura gerou uma prévia junto ao texto da refeição. Em 375 × 812, os dois botões e o envio ficaram acessíveis. Cancelar uma segunda captura preservou a primeira e o texto. A câmera desligou ao capturar e cancelar. **Enviar** obteve a estimativa de teste e o chat manteve as duas opções para a resposta. A recusa de permissão mostrou a orientação de usar a galeria. Em **Metas**, fotografar o plano deixou a autorização desmarcada e a leitura bloqueada.
- Ainda falta testar o seletor nativo da galeria, a câmera em aparelho físico, a webcam real e a GroqCloud no site publicado. Em Android e iOS, conferir a lente, alternar entre câmera e galeria, corrigir a estimativa por texto e revisar os itens separados. Repetir com rótulo no cadastro, código de barras e troca de foto por PDF no plano. Confirmar que a troca pede nova autorização.

## 19/12/2026 · Player de exercícios e versão 2 dos termos

- `dotnet build -m:1` sem erros nem avisos e `npm --prefix frontend run build` aprovado. `git diff --check` sem problemas.
- `node --test testes/etapa1.test.mjs testes/quiz-metas.test.mjs` aprovou 30 de 30. O cadastro rejeita a versão 1. Os cabeçalhos da API em `/saude` coincidem com os da Vercel, exceto HSTS, que não se aplica ao HTTP do teste. A CSP limita os quadros ao caminho do player. O catálogo manteve 304 exercícios, 273 IDs válidos e 31 buscas.
- `dotnet run --no-build --project backend/DoceControle.Tests` aprovou 11 verificações puras e 49 de integração. Os testes cobrem contas anteriores aos termos e contas da versão 1 com maioridade já declarada. O aceite com versão antiga falha e o da versão 2 elimina a pendência. Conferidos também o isolamento das contas e os cabeçalhos. Bancos descartáveis no Atlas.
- No navegador, build local com os cabeçalhos de `frontend/vercel.json`, catálogo do projeto, ficha e conta fictícias, YouTube real. Nenhum iframe na lista ou no editor antes de tocar em **Ver vídeo**. O agachamento livre tocou na ficha no desktop. O vídeo de supino carregou no editor. Na simulação de 375 × 812, o player mediu 313 × 200. A reprodução e a entrada e saída da tela cheia funcionaram pelo teclado. O teste automatizado de toque no iframe da janela de ilustrações ficou inconclusivo por causa do posicionamento fracionário. Esc fechou o vídeo e voltou às ilustrações. O X removeu o iframe e devolveu o foco ao botão. Uma série concluída e a carga de 12 kg digitada na série seguinte permaneceram na sessão. Conferidos o link de busca para exercício sem vídeo, o link alternativo do player, a tela de termos pendentes e a política pública. Console sem erros ou avisos.
- Não houve publicação, teste em aparelho físico, conferência individual de todos os vídeos nem revisão jurídica. Os vídeos dependem da disponibilidade e das permissões do YouTube.

## 19/12/2026 · Chat de estimativas

- `dotnet build -m:1` sem avisos ou erros e `npm --prefix frontend run build` aprovado. O build paralelo inicial terminou sem diagnóstico no ambiente restrito. A execução em série com restauração passou.
- `node --test testes/etapa1.test.mjs testes/quiz-metas.test.mjs` aprovou 30 de 30. Em seguida, `dotnet run --no-build --project backend/DoceControle.Tests` aprovou 11 verificações puras e 48 de integração. Os testes com o Atlas usaram bancos descartáveis e acesso de rede liberado para a execução. GroqCloud e Open Food Facts simulados.
- A API recebeu foto com legenda, correção por texto sem reenviar a foto, troca e remoção simultâneas, ajuste de peso, acréscimo, resposta sem mudança, nova foto e descarte parcial. Conferidos o isolamento entre duas contas, a cota devolvida após resposta inválida, os bloqueios de Premium, consentimento e cota, a exportação sem texto da conversa, a confirmação única e a preservação da sugestão confirmada após revogar a IA. O cadastro avulso recebeu contexto sem criar alimento automaticamente.
- Navegador com build local, conta fictícia e respostas simuladas. Foto de teste com legenda, Enter, arroz de 100 g preservado e frango de 120 g trocado por tilápia. Os totais ficaram zerados até **Adicionar à refeição**, depois surgiram dois itens editáveis, sem duplicação. Na criação avulsa, a correção de pão para pão integral apareceu antes de salvar. A 375 px, as duas abas ficaram lado a lado, a troca de aba preservou o rascunho e o descarte manteve a banana escolhida manualmente.
- Não validados nesta etapa o reconhecimento com a GroqCloud real, a câmera de celular físico, o leitor de tela, um código de barras real e o site publicado. O simulador visual serviu os arquivos compilados e respostas fictícias sem o ícone do cabeçalho. Os testes de API usaram o backend real separadamente.

## 18/12/2026 · Envio e registros de IA mantidos no banco

- Envio ao GitHub autorizado por Lucas: `8dfe0bf..c902b20` às 13h57 e a reversão `d16daf1` às 14h01. A conferência do pacote enviado não achou segredo ou conexão. O único dado pessoal é o e-mail de contato que Lucas escolheu.
- A Vercel publicou o site novo: o pacote JavaScript traz a política. O Render publicou a API nova: `/saude` 200, `PUT /api/conta/nome` e `GET /api/conta/exportar` sem login dão 401, e uma rota inexistente dá 404. Pela Vercel, `/api/conta` e `PUT /api/conta/senha` sem login dão 401 com `Cache-Control: no-store`.
- Reversão (`d16daf1`): `dotnet build` sem avisos, `npm --prefix frontend run build` aprovado, C# com 11 verificações puras e 48 de integração, Node com 29 de 29. O teste da etapa 1 agora confere que a sugestão confirmada continua no banco depois de gravar a refeição.
- Leitura sem dados pessoais no banco de produção, depois da reversão: 7 contas, 6 refeições com IA (de 17 e 18/12) ligadas a 6 sugestões que não estão mais no banco, nenhuma sugestão guardada e 3 contadores de uso, de 17 e 18/12. A limpeza apagou as 6 sugestões confirmadas e nenhum contador (ver o registro de incidentes no [LGPD.md](LGPD.md#registro-de-incidentes)).
- Não testados: se a reversão já está no ar no Render (sem login não há diferença visível entre as duas versões); login, telas internas e o console no site publicado, que precisam da conta de Lucas; e a tela de termos novos com uma conta real.

## 18/12/2026 · Prazo de guarda (opção A), desfeito

Feito pelo Claude Code (commit `2b7729a`), compilado na mesma pasta temporária. Desfeito no mesmo dia em `d16daf1`, porque Lucas decidiu manter os registros de IA no banco.

- `dotnet build` sem avisos ou erros. `npm --prefix frontend run build` aprovado. `git diff --check` limpo.
- `dotnet DoceControle.Tests.dll`: 11 verificações puras e 49 de integração. A nova grava dois contadores (31 e 30 dias atrás) e duas sugestões (uma confirmada, uma pendente), roda `LimpezaDados.ExecutarAsync` e confere que só sumiram o contador de 31 dias e a sugestão confirmada.
- `node --test testes/etapa1.test.mjs testes/quiz-metas.test.mjs`: 29 de 29. Depois de gravar a refeição com a sugestão, a exportação vem sem sugestões, a mesma sugestão é recusada (400) e a refeição editada continua com os itens marcados como da IA.
- No navegador do Claude, `/privacidade` mostrou a lista "Por quanto tempo" com os prazos novos. Sem erro no servidor.
- Não testados: a limpeza diária com a API ligada por mais de 24 horas (o teste chama a função direto) e a limpeza no Atlas de produção, que só roda depois do envio e do deploy do Render.

## 18/12/2026 · Decisões de LGPD (política, exportação, dados de acesso, maioridade e saída)

Feito pelo Claude Code (commits `6f0166f` e `e18a274`), compilado na mesma pasta temporária da entrega de segurança.

- `dotnet build` dos dois projetos sem avisos ou erros. `npm --prefix frontend run build` aprovado. `git diff --check` limpo.
- `dotnet DoceControle.Tests.dll`: 11 verificações puras e 48 de integração no Atlas, em bancos descartáveis. As sete novas conferem: o cadastro sem a maioridade recusado com `sem_maioridade`; a exportação como anexo `no-store`, com conta, plano, 2 refeições com o nome do alimento, 2 treinos, a ficha e o alimento próprio, sem `senhaHash` nem `versaoSessao`; o nome alterado e o nome vazio recusado; o e-mail alterado só com a senha atual (403 com a errada); a senha de 10 caracteres recusada e a de 18 aceita, com 401 para o cookie copiado de outro aparelho e o atual mantido; a conta marcada como antiga com `termosPendentes`, recusas sem a maioridade e com a versão 0, e aceite com a versão 1; e "sair" com 401 para a cópia do cookie e novo login aceito.
- `node --test testes/etapa1.test.mjs testes/quiz-metas.test.mjs`: 29 de 29. O cadastro sem a maioridade responde `sem_maioridade`, a conta nova vem sem termos pendentes, o quiz recusa 17 anos e aceita 18. Os testes que usavam 16 e 17 anos passaram a usar adultos.
- No navegador do Claude, com a API em desenvolvimento e o banco `tatufit_teste_visual`, uma conta descartável foi criada pelo formulário e excluída no fim, quando o login dela passou a dar 401. A política abriu sem login em `/privacidade`. O cadastro recusou o envio sem "Tenho 18 anos ou mais". Na tela Conta, nome, e-mail e senha mudaram, e a senha errada na troca de e-mail mostrou "Senha incorreta.". "Baixar meus dados" iniciou o download com o nome `tatufit-meus-dados-2026-12-18.json`. Com a conta marcada como antiga no banco de teste, Hoje, Alimentação e Mais mostraram a tela de termos, Conta abriu com o aviso, o envio sem marcar foi recusado e o aceite liberou o site. O quiz mostrou "De 18 a 100". Não houve violação da CSP nem erro no servidor. O console só teve os 401 e o 403 esperados.
- Região do Atlas conferida pelas etiquetas do comando `hello`: AWS `SA_EAST_1`, sem imprimir a conexão.
- Não testados: o site publicado, porque os commits não foram enviados e o Render segue com a API antiga; as telas novas no celular e com leitor de tela; a digitação real de uma senha curta (o teste automático não aciona o `minLength` do navegador, mas a API recusa); a região do Render, que só aparece no painel; e `npm audit`, que não foi repetido porque não há dependência nova.

## 18/12/2026 · Segurança e LGPD

Feito pelo Claude Code (commits `b443b5c` e `07ba057`). O TatuFit aberto por Lucas prendia `bin\Debug`, então a API e os testes foram compilados numa pasta temporária, que também serviu de `TATUFIT_DLL_TESTE`.

- `dotnet build` dos dois projetos e `npm --prefix frontend run build` sem avisos ou erros. `git diff --check` limpo.
- `dotnet DoceControle.Tests.dll`: 11 verificações puras e 41 de integração no Atlas, em bancos descartáveis. As cinco novas conferem cabeçalhos (`nosniff`, `DENY`, CSP e ausência de `Server`) e `no-store` em `/api/conta`; 403 `origem_invalida` com `Sec-Fetch-Site: cross-site` e 200 com `same-origin`; 413 para 11 MB; três senhas erradas num e-mail sem conta seguidas de 429 `login_bloqueado`, com o e-mail em maiúsculas (limite de 3 só no teste); e 401 para leitura e gravação com o cookie copiado de outro aparelho depois da exclusão da conta.
- `node --test testes/etapa1.test.mjs testes/quiz-metas.test.mjs`: 29 de 29.
- No navegador do Claude, com a API em modo de desenvolvimento e o banco `tatufit_teste_visual`, foi criada uma conta descartável, apagada no fim. Hoje, Metas, Treinos (com as imagens), Conta e Histórico abriram sem violação da CSP nem erros além do 401 anterior ao login. Com a CSP ativa, o PDF.js converteu um PDF sintético de uma página, o WebAssembly da leitora compilou e a leitora devolveu zero códigos numa imagem em branco.
- `npm audit --omit=dev` e `dotnet list package --vulnerable --include-transitive` sem vulnerabilidades conhecidas.
- Depois do envio ao GitHub, a Vercel publicou a página com a CSP, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` e HSTS. A página de entrada de `tatufit.vercel.app` abriu no navegador sem violação da CSP. `/api/conta` ainda respondeu 401 com `Cache-Control: public, max-age=0, must-revalidate`, porque o Render segue com a API antiga.
- Não testados: as telas internas do site publicado, sem login de Lucas; o `no-store` da API atrás da Vercel, que depende do deploy no Render; a leitura de um código de barras real e a câmera no celular; o bloqueio por e-mail com a API atrás da Vercel e do Render; e se a Vercel repassa `Sec-Fetch-Site` ao Render (sem o cabeçalho o pedido passa, como antes).

## 18/12/2026 · Conferência das estratégias do quiz

Validação dos commits `40affa8` e `f889e06`, feitos pelo Codex. A documentação e esta conferência foram feitas pelo Claude Code.

- `npm --prefix frontend run build`, que inclui `tsc --noEmit`, e `dotnet build` com pasta de saída temporária concluídos sem avisos ou erros. O TatuFit aberto por Lucas não foi encerrado.
- `node --test testes/quiz-metas.test.mjs` aprovou 18 testes. Os três novos conferem: Mais proteínas bloqueada por passar de 40% (154 g, 40,3% de 1.530 kcal) com a Equilibrada compatível na mesma data (133 g); o limite exato de 40% aceito com 101 dias; o ritmo gradual liberando a opção; e as respostas preservadas. Também conferem os bloqueios em todas as estratégias para menor de 18 anos, condição de saúde e perfil incompatível, a quantidade conferida antes da data e a mensagem do editor por nutriente. Dois testes antigos passaram a esperar o bloqueio abaixo de 1.200 kcal e o motivo dos 40%.
- No navegador do Claude, com a API compilada em pasta temporária e o banco descartável `tatufit_teste_visual` no Atlas, foi usada uma conta de teste com o perfil dos testes: perder gordura e preservar massa, 35 anos, 165 cm, 70 kg, levemente ativa, força e cardio 3 × 40 min, ritmo moderado e 5 kg em 100 dias. A quantidade de 30 kg mostrou o erro de peso final antes da data. A pergunta de prazo mostrou 100 dias e 0,35 kg por semana, o corte limitado a 20%, o botão com a data sugerida e o motivo de Mais proteínas. Na distribuição, cada opção trouxe os gramas ou o motivo, Mais proteínas desabilitou "Próxima" e o botão "Usar Equilibrada e manter a data" fez a troca. O resultado trouxe 1.530 kcal, 133 g de proteína, 51 g de gordura, 135 g de carboidratos e 25 g de fibras, além dos botões "Rever ritmo e prazo" e "Trocar estratégia". Com condição de saúde assinalada, apareceram o título "Por que o quiz não gerou uma sugestão?", o motivo, o aviso de cuidado e apenas "Rever respostas". A largura de 375 px manteve a pergunta de distribuição legível. O console não teve erros além do 401 anterior ao login.
- Não testados: aplicar e salvar o plano, o botão "Rever a data", leitores de tela, aparelho físico e revisão por nutricionista. As suítes da API (`etapa1` e C#) não foram repetidas porque os dois commits só mudam o frontend e o teste do quiz. A última execução está em "Data da meta de peso".

## 18/12/2026 · Data da meta de peso

Compilações de produção do frontend e local do .NET concluídas. Passaram 15 testes do quiz, 11 testes em Node da API contando o agrupador e 11 verificações puras e 36 de integração em C#. A API foi testada com banco descartável no Atlas, inclusive para prazo de 32 dias, datas inválidas e formato antigo. No Chrome isolado, com API simulada, o calendário exibiu um prazo de 83 dias, a sugestão trouxe a data correspondente e a reabertura preservou o dia escolhido. Também foram conferidos a remoção, o plano antigo e os layouts de 370 e 820 px. O seletor nativo não foi testado em aparelho físico.

## 18/12/2026 · Planejamento de peso

- `npm --prefix frontend run build` e `dotnet build --no-restore -m:1` concluídos. O Windows inicialmente bloqueou a DLL do servidor aberto. Com o servidor fechado a pasta padrão foi recompilada sem erros ou avisos.
- `node --test testes/quiz-metas.test.mjs` aprovou 14 testes. Incluem o recálculo das calorias pelo prazo, o teto de cada ritmo, a sugestão de semanas, metas inviáveis, ajuste por treino sem soma dupla de energia, estratégias, revisão em gramas e em porcentagem.
- `node --test testes/etapa1.test.mjs` contabilizou 11 aprovações incluindo o agrupador. Validou inclusão, consulta no dia, vigência anterior, rejeição sem alterar o plano e remoção da meta. `dotnet run --no-build --project backend/DoceControle.Tests` aprovou 11 verificações puras e 36 de integração. Bancos descartáveis no Atlas, Groq e códigos de barras simulados.
- No Chrome isolado, com a página de Metas e dados simulados, a rotina percorreu as nove perguntas, confirmou o bloqueio de um prazo excessivamente curto, reviu uma sugestão de prazo maior, conferiu a distribuição personalizada nos dois modos e verificou o envio só depois de salvar. Também conferiu a retirada da meta e o layout em contêineres de 370 e 820 px. O teste de tela e o de persistência foram separados. Não houve alteração de plano de uma conta real, teste em aparelho físico, publicação ou validação clínica.

## 18/12/2026 · Fibras, quiz e histórico

- A compilação do frontend e a do .NET passaram. Uma instância antiga bloqueou a DLL durante a primeira tentativa. As suítes de integração usaram uma pasta de saída temporária, com `TATUFIT_DLL_TESTE` apontando para a API compilada. O build padrão também foi concluído.
- Quiz em Node com 8 testes aprovados. API em Node com 10 testes contabilizados incluindo o agrupador. C# com 11 verificações puras e 36 de integração no Atlas. Os testes usam bancos descartáveis. Cobertura de cadastro parcial, porção, rótulo, histórico, relatório, mudança de plano, calorias após treino, zero preservado, migração repetida e SQLite. Groq e Open Food Facts foram simulados.
- No banco do projeto a atualização alcançou os 91 alimentos e todos os itens de refeições existentes. Nenhum campo ficou ausente. A segunda execução alterou zero documentos.
- Chrome isolado com dados fictícios. Os círculos foram conferidos em cartões de 284, 360 e 500 px no tema escuro. Duas porções de arroz foram agrupadas e ordenadas abaixo do feijão. O quiz foi percorrido em tema claro e entregou os cinco valores ao aplicar. Não houve envio de documentos reais à IA, teste de impressão física nem publicação.

Execução local em 17/12/2026 no Windows. SDK .NET 10.0.400, Node 24.24.0 e npm 11.6.2. Consulte [README.md](../README.md) para instalar as dependências e iniciar o site.

## Como reproduzir

Execute na raiz do repositório com Node e npm no PATH. Na primeira execução ou após mudanças no arquivo de dependências, use `npm --prefix frontend ci`.

```powershell
dotnet build
npm --prefix frontend run build
dotnet run --no-build --project backend/DoceControle.Tests
node --test testes/etapa1.test.mjs
git diff --check
```

No ambiente original do Codex, o npm foi preparado localmente porque não estava no PATH. Se a pasta de trabalho original ainda existir e o npm estiver ausente, a configuração abaixo permite utilizar as ferramentas já preparadas nesta sessão. É opcional e vale apenas no terminal atual.

```powershell
$apoio = [IO.Path]::GetFullPath((Join-Path (Get-Location) '..\..\work'))
if (Test-Path -LiteralPath (Join-Path $apoio 'npm.cmd')) {
    $env:Path = "$apoio;$env:Path"
    $env:DOTNET_CLI_HOME = Join-Path $apoio 'dotnet'
    $env:NUGET_PACKAGES = Join-Path $apoio 'nuget'
    $env:NUGET_HTTP_CACHE_PATH = Join-Path $apoio 'nuget-cache'
    $env:NPM_CONFIG_CACHE = Join-Path $apoio 'npm-cache'
}
```

Os testes exigem conexão local entre processos no endereço `127.0.0.1`. Se o ambiente bloquear localhost, a API pode iniciar e o teste ainda assim expirar. Não há necessidade de internet ou chave real durante o teste após restaurar e compilar.

## Resultado automatizado

| Verificação | Resultado |
|---|---|
| `dotnet build` | Aprovado, sem avisos ou erros de compilação. |
| `npm --prefix frontend run build` | Aprovado com verificação de tipos e build de produção do Vite. |
| `node --test testes/etapa1.test.mjs` | Dez testes contabilizados pelo Node, incluindo o agrupador e nove cenários. Nenhuma falha. |

O projeto `backend/DoceControle.Tests` executa 11 verificações de regras sem servidor. Todas passaram. Execute com `dotnet run` conforme acima.

O [teste de integração](../testes/etapa1.test.mjs) inicia o backend compilado com um banco MongoDB descartável (`tatufit_teste_node_*`, exige `Mongo__ConexaoUrl`), substitui a GroqCloud e o catálogo de códigos de barras por um servidor local, gera credenciais fictícias por execução, reinicia a API e remove a pasta de teste ao terminar.

1. **Conta** — Rejeitar acesso anônimo e cadastro sem consentimento obrigatório. Cadastrar, receber cookie HttpOnly e conferir dia sem plano.
2. **Metas** — Conferir ordenação, divisão, validação de nomes repetidos, limite personalizado e substituição na mesma data.
3. **Registros** — Conferir alimento e totais, exemplos, histórico, relatório, alteração de refeição e recálculo após exclusão.
4. **IA simulada** — Bloquear envio sem autorizações, validar arquivo, transcrever meta de kcal, descartar horário inválido e conferir que a leitura não salva o plano. Consumir a cota de dois usos configurada só para o teste, verificar 429 e revogar o consentimento.
5. **Reinício** — Preservar a sessão, existência das metas, consentimento e cota. Testar saída, novo login, rotas antigas indisponíveis e exclusão da conta de teste.
6. **Calorias** — Validar a meta sem limite de carboidratos, a proporcionalidade por porção, o cálculo com e sem rótulo e a consulta simulada por código.
7. **Treinos** — Testar atividade estimada e informada, percentual ausente e em 0, 50 e 100%, edição de data e duração, mudança de vigência, exclusão, reinício e separação entre contas.

8. **Fichas** — Verificar catálogo, limites, isolamento por conta, cópia da ficha, progresso e UTC após reinício, rejeição de versões antigas e descarte. Duas conclusões simultâneas devolveram 200 e 409. O diário ficou com um registro de 180 kcal e a meta de teste passou de 2.000 para 2.180 kcal.
9. **IA de texto** — Identificar arroz cadastrado, descartar a sugestão, obter uma proposta de alimento e comprovar bloqueio por consentimento e por cota com o provedor simulado.

O teste de integração aciona o teste inicial de arroz com a GroqCloud simulada. O catálogo tem 304 códigos únicos. Foram lidos 608 arquivos WebP, verificadas as assinaturas e a diferença entre os dois quadros de cada movimento. Uma conferência adicional da entrega decodificou os 608 WebP e comparou seus bytes com os arquivos da versão de origem indicada no índice. O teste grava e exclui uma ficha com leg press e continua validando uma ficha antiga com supino.

## Interface do TatuFit

Em 17/12/2026, na nova biblioteca em modo escuro, conferir 304 exercícios, a segunda página e a busca por “leg press”. O filtro Máquina mostrou cinco correspondências. A inclusão na ficha e a abertura das duas imagens funcionaram. A verificação visual usou desktop e largura simulada de 360 px. As ilustrações não foram todas inspecionadas visualmente nem validadas por um profissional.

Em conta fictícia, conferir o aviso sem faixa lateral, o editor em desktop e a largura simulada de 360 px. Foram exercitados a abertura das duas posições, a busca, a ordenação e o registro de séries. Após corrigir a leitura do início UTC no SQLite, uma sessão de remada unilateral com 7,5 kg foi retomada e registrada no horário local correto. Os últimos textos de consentimento e do iniciador foram compilados sem nova revisão visual.

O servidor simulado verificou a rota, o modelo, o esquema solicitado, o uso de credencial fictícia, imagens de refeição e rótulo, páginas de plano, revogação e retorno de limite do provedor sem consumo da cota do TatuFit. Verificar que consentimento sem provedor é recusado. O módulo de produção do PDF.js foi exercitado com um adaptador de canvas em Node e documentos sintéticos de uma e quatro páginas. Conferidos a ordem, a seleção, o JPEG e a rejeição de páginas repetidas ou fora da faixa. Para o teste real, seguir [o guia](../README.md#ativar-a-groqcloud).

Em uma instância local com base separada e IA desligada, criar conta de teste, definir 2.000 kcal com 50% sem limite de carboidratos, registrar musculação moderada de 60 minutos com peso fictício de 80 kg. Foram exibidos 200 kcal ativas, ajuste de 100 kcal e meta de 2.100 kcal em Hoje, Alimentação e Treinos. O campo de tempo sem comer não apareceu. Conferidos entrada e painel em desktop e a navegação, as metas e o formulário de treino em 360 px simulados. Os últimos ajustes de layout e leitura de produtos foram compilados e testados na API, sem nova rodada visual completa.

## Roteiro de interface da Etapa 1, antes da reformulação

- Com IA desativada, criar uma conta fictícia e configurar 180 g de carboidratos e 90 g de proteína em seis refeições. Conferir 30 g e 15 g por refeição em Dieta e as metas diárias em Hoje.
- Navegar pelo menu, histórico e relatório. Conferir que a tabela mostra dia, carboidratos, limite, proteínas e gorduras. Encerrar a sessão.
- Em larguras de 390 e 320 pixels, conferir o menu, o gráfico, a distribuição e o atalho de confirmação. Os testes foram em navegador com largura simulada.
- Com o provedor simulado, abrir **Importar plano alimentar com IA** e confirmar o envio do arquivo fictício. A proposta de 165 g foi dividida em 95 g e 70 g, com 72 g de proteína no dia. A cota exibida caiu de cinco para quatro. O botão de envio voltou a ficar bloqueado até nova confirmação. A mensagem de revisão desapareceu após salvar.

Todos os valores são dados fictícios de teste do software.

## MongoDB (Etapa 4)

Os testes em C# ganharam verificações de integração que rodam quando `Mongo__ConexaoUrl` está no ambiente, em bancos descartáveis `tatufit_teste_*` apagados ao final:

- **Camada de dados** — Hora local preservada sem fuso e consulta por dia local às 22h30. Plano com metas embutidas, `DateOnly` e `TimeOnly`. 40 IDs pedidos em paralelo sem repetição. Cota de 3 usos com 20 pedidos simultâneos, devolução após falha, plano sem limite e limite zero. Sessão única por conta.
- **Importação** — SQLite sintético no formato do EF Core, com carga inicial já feita no MongoDB. Confere contagens de todas as tabelas, chave de sessão, itens embutidos, hora local, totais, ordem das metas, sessão em andamento, contadores após os IDs importados e recusa da segunda importação.
- **API real** — Cadastro e e-mail único. Meta do dia e substituição no mesmo dia. Refeição com hora local e aviso de limite. Edição que recalcula o dia. Alimento em uso não excluído. Treino com ajuste da meta. Um treino em andamento por vez. Conflito de versão da sessão. Finalização que gera um único registro. Login mantido após reiniciar a API. Exclusão de conta sem sobras.

**Resultado em 17/12/2026, no Atlas M0 de Lucas, com Node 26.15.1 e npm 11.21.3:** `dotnet build` e `npm --prefix frontend run build` sem erros. `node --test testes/etapa1.test.mjs`: 10 de 10. `dotnet run --no-build --project backend/DoceControle.Tests`: 11 verificações puras e 30 de integração com o MongoDB. A primeira rodada do teste em Node encontrou uma diferença real: o início da sessão de treino saía com 7 casas decimais na resposta de `iniciar` e com 3 casas depois de lido do banco. O valor agora é arredondado ao milissegundo ao criar a sessão (`BancoDeDados.AoMilissegundo`). Com o iniciador sem `Mongo__ConexaoUrl`, apareceu a mensagem que orienta a configuração. Com um endereço inacessível, apareceu a mensagem sobre conexão e Network Access.

A importação dos dados reais foi executada com contagens conferidas pelo próprio importador. Lucas conferiu o site com a própria conta e confirmou os dados. O site subiu com o banco importado: `/saude` e a página inicial responderam 200 e `/api/conta` respondeu 401 sem login. Ainda não feito: o teste com a GroqCloud real. `npm --prefix frontend ci` recusa o `package-lock.json` com o npm 11.21.3 (faltam `@emnapi/core` e `@emnapi/runtime` 2.0.0-beta.2, dependências opcionais). O build usa as dependências já instaladas. Regenerar o lock é uma decisão à parte.

## Iniciador único

Em 17/12/2026, `dotnet build` foi executado sem erros numa pasta temporária, porque a instância aberta prendia `bin\Debug`. As 11 verificações em C# passaram. Uma instância com `IA__AtivarGroq=true`, sem chave e com entrada redirecionada, exibiu o novo aviso, iniciou sem IA e respondeu 200 em `/saude`. Não foram executados `npm --prefix frontend run build` nem `node --test testes/etapa1.test.mjs`, pois o Node.js não está instalado neste computador. A mudança no frontend se limita a dois textos. A digitação interativa da chave e o campo vazio com Enter não foram exercitados de forma automática.

## Quiz de metas e celular

Em 17/12/2026, com Node 26.15.1: `npm --prefix frontend run build` e `dotnet build` sem erros nem avisos. O build do .NET foi feito numa pasta temporária, porque o TatuFit aberto por Lucas prendia `bin\Debug`; o backend não mudou. `node --test testes/quiz-metas.test.mjs`: 6 de 6, com os exemplos conferidos à mão. `node --test testes/etapa1.test.mjs`: 10 de 10. Testes em C#: 11 + 30 de integração no Atlas.

Conferência visual no navegador do Claude Code, com uma conta fictícia num banco descartável (`tatufit_teste_visual`, apagado pelos testes em C#), na largura de 375 px:
- Quiz completo nos dois sentidos: perder, com limite de carboidratos e 4 refeições (1.730 kcal, 112 g e 195 g), e ganhar aos 16 anos, sem limite e com 3 refeições (2.280 kcal e 109 g, com aviso de menor de idade). "Usar no formulário" preencheu os campos e as refeições, e o envio gravou o plano. Depois de salvar, o quiz reinicia fechado.
- Corrigidos: botões de escolha com tamanho de campo de texto, gráfico do histórico com texto de 5 px, tabela "Dia a dia" cortada na lateral (agora cartões por dia, com dias sem refeição numa linha) e botões de período do relatório quebrando em duas linhas.
- Sem problemas encontrados: Hoje, Alimentação, registro de refeição, Treinos, editor de ficha, Conta e relatório. Nenhuma tela passou da largura de 375 px. Em 1.280 px, a tabela do histórico continua como tabela.

Segunda rodada de limpeza no celular, a pedido de Lucas, com uma conta fictícia parecida com a dele (meta de 2.000 kcal, treinos a 100%, cinco refeições, duas acima do limite):
- Cartão "Calorias do dia": título no topo e anel centralizado na tela Hoje, com a mesma proporção do computador (anel de até 13rem e número que acompanha o tamanho do anel, conferido em 375 e 320 px); versão compacta (anel menor ao lado das contas) em Alimentação e Treinos, para o conteúdo principal aparecer antes.
- Cartões de refeição (Hoje): horário e kcal numa linha, carboidratos em outra; aviso curto "+11,8 g de carboidratos"; proteínas e gorduras com nome visível.
- Alimentação: "Acima do limite" ou "Restam X g de carboidratos" numa linha própria.
- Treinos: editar e excluir ao lado da atividade, sem a lixeira solta embaixo.
- Metas: cada refeição em duas linhas (nome e lixeira; horário e carboidratos), com os rótulos "Refeição N" e "Horário" só para leitor de tela; "(opcional)" em texto mais leve.
- Em 1.280 px, o cartão de calorias continua com o anel à esquerda e o formulário de metas mantém os rótulos.

Builds sem erros; quiz-metas 6/6, etapa1 10/10 e C# 11 + 30 depois dessas mudanças.

Não testado: celulares reais (só emulação de largura no navegador), teclado virtual sobre os campos do quiz e leitor de tela no quiz, no histórico em cartões e nas refeições de Metas sem rótulo visível.

## Bike indoor (spinning)

Em 17/12/2026: `npm --prefix frontend run build` e `dotnet build` sem erros nem avisos. Como o TatuFit aberto por Lucas prendia `bin\Debug`, o build foi feito numa pasta temporária e os testes rodaram contra essa API nova: `etapa1` 10 de 10 (uma cópia temporária do teste apontou para a DLL nova; o teste confere os METs 5, 6,8 e 9) e C# 11 + 30 no Atlas. Não houve conferência visual do formulário com a nova opção.

## Registro de refeição com IA

Em 17/12/2026: builds sem erros; `etapa1` 10 de 10 (o simulador devolve um alimento da base, um novo, um com nome repetido e um com valores impossíveis; o teste confere a proposta, o acréscimo à sugestão pendente e a gravação), quiz-metas 6 de 6 e C# 11 + 30. Conferência a 375 px com IA simulada: Enter envia, o campo vira "Faltou algum alimento?", o acréscimo mantém os itens, os totais batem e a gravação criou os dois alimentos novos (origem IA). Não testado: a chamada real à GroqCloud com o esquema novo, os botões "Conferir valores" e "Escolher da base" no navegador, e celular real.

## Vídeos dos exercícios

Em 18/12/2026: os 257 IDs novos foram conferidos um a um pelo oEmbed do YouTube (resposta 200 = o vídeo existe e aceita incorporação); os que responderam 401, 403 ou 404 ficaram de fora ou foram trocados por outro vídeo que passou. O resultado, com título e canal, está em [videos-verificados.txt](videos-verificados.txt), e os títulos foram lidos para confirmar que correspondem ao exercício. Builds sem erros nem avisos (o backend numa pasta temporária, porque o TatuFit aberto prendia `bin\Debug`); `etapa1` 10 de 10, que confere 273 exercícios com vídeo e o formato de 11 caracteres de cada ID; quiz-metas 6 de 6; C# 11 + 30 no Atlas. Não testado: abrir cada vídeo no navegador ou no celular e a revisão da técnica por um profissional.

## O que falta validar

- Pendentes a leitura de arquivos no navegador em dispositivos reais, a resposta real da GroqCloud e a reprodução individual dos 273 vídeos em dispositivos reais. Os desenhos são indicativos.
- A simulação testa o contrato e a revisão. Não comprova a qualidade da extração de fotos ou PDFs reais pelo modelo externo.
- Não foram testados nesta etapa o pagamento externo, a impressão física, o leitor com fotos reais, o executável Windows e a publicação Render/Vercel. O pagamento atual é apenas simulado.
- O DataProtection pode emitir aviso de chaves XML sem criptografia em repouso. As chaves agora ficam na coleção `chavesSessao`, protegidas pelo acesso ao Atlas. Avaliar proteção adicional antes de abrir o site a mais pessoas.
