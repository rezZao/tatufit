# LGPD e segurança do TatuFit

Avaliação técnica feita pelo Claude Code em 18/12/2026, a pedido de Lucas ("preciso da skill de lgpd, e deixar o site muito seguro"). **Não é parecer jurídico.** Antes de abrir o site a mais pessoas ou de comercializar, revisar com um advogado de proteção de dados. As citações são da Lei nº 13.709/2018 (LGPD) e de resoluções da ANPD; conferir se continuam vigentes.

Use este documento ao mudar qualquer coisa que colete, guarde, mostre ou envie dados pessoais. A skill local `.claude/skills/lgpd` (só no computador de Lucas, a pasta `.claude` não é versionada) aplica este roteiro no Claude Code; o Codex deve segui-lo pela indicação no [AGENTS.md](../AGENTS.md).

## Quando a lei se aplica

- A LGPD não se aplica ao tratamento feito por pessoa natural para fins exclusivamente particulares e não econômicos (art. 4º, I). Enquanto só Lucas usa, o TatuFit está nessa exceção.
- Com contas de amigos, os dados são de terceiros. Com a comercialização prevista, há fim econômico. **Tratar como se a lei já se aplicasse.**
- Lucas é o controlador (art. 5º, VI). MongoDB Atlas, Render, Vercel e GroqCloud atuam como operadores (art. 5º, VII).
- Dados de refeições, metas, treinos e peso são dados referentes à saúde, portanto **sensíveis** (art. 5º, II). A base legal é o consentimento específico e destacado (art. 11, I), que o cadastro já exige em separado.
- Encarregado: a Resolução CD/ANPD nº 2/2022 dispensa agentes de pequeno porte de indicar encarregado, mas exige um canal de comunicação com o titular, que é o e-mail da [política de privacidade](#política-de-privacidade-e-versões-dos-termos). A dispensa não vale para tratamento de alto risco, e dados sensíveis são um dos critérios. Enquanto o uso for restrito a amigos, provavelmente não há larga escala. Reavaliar antes de comercializar.

## Inventário de dados (art. 37)

| Dado | Onde fica | Categoria | Finalidade | Base legal | Guardado até |
|---|---|---|---|---|---|
| Nome, e-mail, hash da senha (PBKDF2 do ASP.NET Identity) | `usuarios` | Pessoal | Conta e login | Execução do serviço pedido pelo titular (art. 7º, V) | Exclusão da conta |
| Datas dos consentimentos (saúde e GroqCloud), versão e data do aceite dos termos (`VersaoTermos`, `TermosAceitosEm`) e data da declaração de maioridade (`MaioridadeDeclaradaEm`) | `usuarios` | Pessoal | Provar o consentimento (art. 8º, § 2º) e a restrição a maiores de 18 | Obrigação do controlador | Exclusão da conta |
| Versão da sessão (`VersaoSessao`) | `usuarios` | Técnico | Encerrar o login em todos os aparelhos ao sair ou trocar a senha | Execução do serviço e segurança (art. 7º, V, e art. 46) | Exclusão da conta |
| Plano (gratuito ou premium) | `usuarios` | Pessoal | Liberar recursos | Art. 7º, V | Exclusão da conta |
| Metas de calorias, macronutrientes, fibras e perda de peso (quilos e datas) | `planos` | Sensível (saúde) | Montar a dieta e o painel | Consentimento específico (art. 11, I) | Exclusão da conta |
| Refeições: alimentos, quantidades, horários | `refeicoes` | Sensível | Diário, histórico e relatório | Art. 11, I | Exclusão da conta |
| Treinos, fichas e sessões: atividade, duração, intensidade, peso corporal, kcal | `treinos`, `fichas`, `sessoesTreino` | Sensível | Ajustar a meta do dia | Art. 11, I | Exclusão da conta |
| Alimentos cadastrados pelo usuário | `alimentos` | Pessoal | Registro de refeições | Art. 11, I | Exclusão da conta |
| Itens sugeridos pela IA (sem o texto livre e sem a foto) | `sugestoesIA` | Sensível | Confirmar a refeição sugerida | Art. 11, I | Exclusão da conta, por decisão de Lucas. As pendentes somem ao descartar, ao pedir outra ou ao revogar a IA |
| Mensagens do chat, prévia da foto e estimativa de alimento avulso | Memória da tela. Cada envio passa pela API | Sensível | Corrigir a estimativa antes da inclusão ou do cadastro | Consentimento de saúde e autorização opcional da GroqCloud | Sem histórico persistente. A conversa da refeição sai da tela ao adicionar ou descartar, a do cadastro ao fechar o formulário. Sair da tela encerra ambas |
| Contador diário de uso da IA | `usosIA` | Pessoal | Cota diária | Art. 7º, V | Exclusão da conta, por decisão de Lucas |
| Respostas do quiz (idade, altura, peso, atividade, condições de cuidado) | Só no navegador | Sensível | Sugerir metas | Art. 11, I | Não chegam ao servidor. Só o plano confirmado é gravado |
| Fotos de refeição, rótulo e páginas do plano alimentar | Prévia no aparelho e, após envio, memória da API | Sensível | Leitura pela IA | Art. 11, I, com confirmação a cada plano | O TatuFit não grava o arquivo. O EXIF/GPS é removido antes do envio |
| Vídeo da câmera no navegador | Memória do aparelho, sem áudio | Potencialmente sensível | Enquadrar e tirar uma foto por escolha do usuário | Permissão do navegador e consentimentos do fluxo escolhido | O vídeo não é gravado nem enviado. A captura termina ao fotografar, fechar a janela ou ocultar a página |
| Cookie `dococontrole.sessao` (código da conta e versão da sessão) | Navegador | Identificador | Manter o login | Necessário ao serviço | 60 min sem uso, ou até sair ou trocar a senha em qualquer aparelho |
| E-mail ou endereço IP com tentativas de login | Memória da API | Pessoal | Barrar tentativa de senha (art. 46) | Legítimo interesse em segurança (art. 7º, IX) | Até 15 min, some ao reiniciar |
| Tema claro ou escuro | `localStorage` | Preferência | Aparência | Necessário ao serviço | Até limpar o navegador |
| ID do vídeo escolhido, origem do site, IP e informações do navegador | Conexão direta do navegador ao YouTube ao escolher **Ver vídeo** | Técnico e de uso. O ID pode indicar o exercício | Mostrar a demonstração solicitada | Escolha opcional informada no cadastro, nos termos e na política | Sem registro de visualizações no TatuFit. No YouTube, vale a [política do Google](https://policies.google.com/privacy?hl=pt-BR) |

O TatuFit não instala ferramentas de análise de uso nem usa dados para publicidade. O player externo opcional pode usar armazenamento no navegador. O registro (log) da API fica no nível Warning e não grava conteúdo de refeições, e-mails nem endereços IP.

## Operadores e transferência internacional (art. 33)

| Operador | Recebe | Observação |
|---|---|---|
| MongoDB Atlas (M0), da MongoDB, Inc. (EUA) | Todos os dados da tabela acima | Cluster na AWS `sa-east-1`, **São Paulo**. Conferido em 18/12/2026 pelas etiquetas do comando `hello` do MongoDB, sem expor a conexão |
| Render, da Render Services, Inc. (EUA) | Todo pedido à API, em trânsito e em memória | **Fora do Brasil**: o Render não tem região no Brasil. O serviço `docecontrole-api` fica em Oregon (EUA), conferido no painel em 18/12/2026 |
| Vercel, da Vercel Inc. (EUA) | Páginas e todo pedido à API, no repasse de `/api` | Os dados passam pela rede global da Vercel em trânsito, inclusive fora do Brasil |
| GroqCloud | Texto, foto ou páginas do plano e, para refeições, catálogo de alimentos, só com consentimento. Nas respostas, também a estimativa em revisão | Habilitar Zero Data Retention ([README](../README.md#ativar-a-groqcloud)) |
| Open Food Facts | Só o número do código de barras | Sem dado pessoal |
| YouTube (Google) | ID do vídeo, origem do site, IP e informações do navegador ao escolher **Ver vídeo**. A busca externa leva o nome do exercício e o equipamento | Pode haver tratamento fora do Brasil. O player usa o [modo de privacidade avançada](https://support.google.com/youtube/answer/171780?hl=pt-BR). A busca e o link alternativo abrem outra aba |

O banco fica no Brasil, mas Render, Vercel e GroqCloud tratam dados fora dele, então há transferência internacional. O art. 33 admite, entre outras hipóteses, cláusulas-padrão contratuais (Resolução CD/ANPD nº 19/2024) ou consentimento específico e destacado para a transferência (art. 33, VIII). Desde 18/12/2026, o TatuFit usa o consentimento: o cadastro e o aceite dos termos novos citam Atlas, Render e Vercel e a passagem por servidores fora do Brasil no mesmo destaque do consentimento de saúde. A GroqCloud segue com o consentimento próprio e opcional.

## Política de privacidade e versões dos termos

- A política fica em `/privacidade` ([Privacidade.tsx](../frontend/src/paginas/Privacidade.tsx)), aberta a todos, com link na entrada, no cadastro, na tela Mais e na tela Conta. A versão 2 de 19/12/2026 acrescenta o player do YouTube. Contas com versão 0 ou 1 recebem a tela de novo aceite. O uso dos vídeos continua opcional.
- O controlador é Lucas Lima, e o canal do titular é o e-mail que Lucas escolheu para a política. O nome e o e-mail ficam públicos no site e no repositório por decisão dele.
- O prazo de resposta informado é de 15 dias (art. 19, II).
- Mudanças nas finalidades, nos operadores, na transferência ou nos direitos exigem informar o titular com destaque (art. 8º, § 6º). Para isso, suba `Termos.Versao` em `EndpointsConta.cs` e `versaoTermos` em `frontend/src/api.ts` e atualize a lista "o que mudou" em `TermosAtualizados.tsx`. Cada conta verá a tela de aceite ao entrar.

## Direitos do titular (art. 18)

| Direito | Situação |
|---|---|
| Confirmação e acesso (I, II e art. 19) | Atendido. "Baixar meus dados", na tela Conta, gera um JSON com tudo o que a conta guarda, a origem e a finalidade (`GET /api/conta/exportar`) |
| Correção (III) | Atendido. Metas, refeições, treinos e fichas são editáveis. Nome, e-mail e senha mudam na tela Conta. E-mail e senha pedem a senha atual |
| Anonimização, bloqueio ou eliminação de excesso (IV) | Pelo e-mail de contato. Não há dado coletado além do necessário |
| Portabilidade (V) | Atendido pelo mesmo JSON, legível por outros programas |
| Eliminação (VI) | Atendido. "Excluir conta e dados" apaga todas as coleções da conta na hora, e o cookie de outros aparelhos deixa de valer |
| Informação sobre compartilhamento (VII) | A política lista Atlas, Render, Vercel, GroqCloud, Open Food Facts e YouTube. O cadastro explica a hospedagem, a IA e os vídeos opcionais |
| Informação sobre não consentir (VIII) | Atendido. O cadastro explica que a IA é opcional e que o registro manual continua |
| Revogação do consentimento (IX e art. 8º, § 5º) | Atendido. A IA é revogável na conta. O consentimento de saúde é revogado pela exclusão, que é gratuita e imediata |
| Petição à ANPD (§ 1º) | Informada na política |
| Crianças e adolescentes (art. 14) | O TatuFit é só para maiores de 18 anos, por declaração no cadastro e no aceite dos termos. A idade não é guardada |

## Segurança (arts. 46 a 49)

Medidas já existentes: senha com hash PBKDF2, cookie HttpOnly e SameSite=Strict (Secure fora do localhost), HTTPS com HSTS na hospedagem, sessão de 60 min, isolamento de todas as consultas pela conta logada, segredos só em variáveis de ambiente, EXIF removido das fotos, cota atômica da IA e limite de 10 tentativas de entrada por minuto por endereço.

Acrescentadas em 18/12/2026 (commits `b443b5c` e `07ba057`), sem mudar regras de negócio:

- **Cabeçalhos** na API (`Servicos/Seguranca.cs`) e na Vercel (`frontend/vercel.json`). Desde 20/12/2026, a `Permissions-Policy` limita a câmera à origem do TatuFit (`camera=(self)`) e bloqueia microfone e localização. Mantidos `frame-ancestors 'none'` e `X-Frame-Options: DENY` contra moldura, `nosniff`, `Referrer-Policy: same-origin` e `Cross-Origin-Opener-Policy`. A CSP permite o player do YouTube no caminho de incorporação, `wasm-unsafe-eval` para a leitora de código de barras e `blob:` para o worker do PDF.js.
- **Sem cache** (`Cache-Control: no-store`) nas respostas da API, por conterem dados de saúde.
- **Origem do pedido**: pedidos que alteram dados com `Sec-Fetch-Site` igual a `cross-site` ou `same-site` recebem 403 (`origem_invalida`). Complementa o SameSite=Strict.
- **Tentativas de senha por e-mail**: 8 erros seguidos bloqueiam o e-mail por 15 min (429, `login_bloqueado`), inclusive para e-mails sem conta, para não revelar quais existem. O login de um e-mail sem conta confere um hash fictício e leva o mesmo tempo. A senha errada ao excluir a conta conta como tentativa. Configurável por `Seguranca__TentativasLogin` e `Seguranca__MinutosBloqueioLogin`.
- **Conta excluída**: cada pedido confere se a conta ainda existe. Antes, outro aparelho conectado podia continuar gravando por até 60 min e deixar dados órfãos.
- **Limites**: corpo de até 10 MB (413 acima disso), 600 pedidos por minuto por endereço na API (`Seguranca__RequisicoesPorMinuto`) e sem o cabeçalho `Server`.
- **Dependências**: `npm audit --omit=dev` e `dotnet list package --vulnerable --include-transitive` sem vulnerabilidades conhecidas em 18/12/2026.

Acrescentadas em 18/12/2026, por decisão de Lucas (commit `6f0166f`):

- **Sair em todos os aparelhos**: o cookie leva a versão da sessão da conta. Sair ou trocar a senha aumenta a versão no banco, e os cookies anteriores recebem 401 no pedido seguinte. A versão fica em memória por até 2 minutos em cada servidor, mas o servidor que atendeu a mudança a aplica na hora. A API roda num servidor só no Render.
- **Senha**: senhas novas precisam ter pelo menos 12 caracteres. Trocar e-mail ou senha exige a senha atual, que conta para o bloqueio por e-mail. Assim, uma sessão esquecida aberta não basta para tomar a conta.

### Riscos conhecidos e não resolvidos

- O **repositório do GitHub está público** e o histórico tem o e-mail pessoal de Lucas como autor. Não há segredos nem dados de saúde nele (conferido em 17/12/2026). Em 18/12/2026, Lucas concordou em voltar o repositório a privado, mas a mudança ainda não foi feita. O mesmo e-mail passou a ser o contato público da política, então reescrever o histórico para escondê-lo perdeu o sentido.
- O Render não tem IP fixo só para o serviço, então o Atlas libera `0.0.0.0/0`. A proteção do banco depende só do usuário e da senha da conexão. Use uma senha longa e um usuário do banco com acesso apenas ao banco `tatufit`.
- A API confia em qualquer `X-Forwarded-For`. Quem chamar o Render direto pode trocar o endereço informado e escapar do limite por IP. O bloqueio por e-mail não depende do endereço e continua valendo.
- Um cookie copiado vale até a pessoa sair ou trocar a senha, ou por 60 min sem uso. Com mais de um servidor da API, a saída pode levar até 2 min para valer nos demais.
- As chaves do cookie ficam sem criptografia adicional na coleção `chavesSessao`. Quem lê o banco já tem os dados. O ganho seria pequeno.
- Senhas antigas de 8 a 11 caracteres continuam valendo até a troca. Nenhuma senha é comparada com listas de senhas vazadas.
- Contas anteriores à política de 18/12/2026 só ficam travadas na interface até aceitar os termos. A API continua respondendo a elas.
- A maioridade é declarada, não verificada.
- Não há alerta de acesso indevido. Os incidentes são anotados à mão no registro abaixo.
- O Atlas M0 não tem cópia de segurança. Um dado apagado por engano não volta.

## Incidente de segurança (art. 48)

Se houver suspeita de vazamento (senha do Atlas exposta, chave da Groq publicada, acesso estranho):

1. Trocar na hora a senha do usuário do Atlas e atualizar `Mongo__ConexaoUrl` no Render e no Windows. Revogar a chave da Groq e gerar outra.
2. Apagar a coleção `chavesSessao` para encerrar todas as sessões. Todos terão de entrar de novo.
3. Anotar o que aconteceu, quando, quais dados e quantas contas foram afetados e o que foi feito.
4. Se houver risco ou dano relevante aos titulares (dados de saúde costumam ser), comunicar a ANPD e os titulares. A Resolução CD/ANPD nº 15/2024 fixa 3 dias úteis a partir do conhecimento. Conferir os prazos diferenciados de agentes de pequeno porte.

### Registro de incidentes

A Resolução CD/ANPD nº 15/2024 pede o registro de todo incidente, mesmo sem comunicação, guardado por 5 anos.

| Data | O que aconteceu | Dados e contas | Providência | Comunicação |
|---|---|---|---|---|
| 18/12/2026 | O commit `2b7729a` (prazo de guarda da opção A) foi enviado ao GitHub às 13h57 (horário de Brasília), ficou no ar no Render das 13h59 às 14h13 (painel do Render, eventos de deploy) e, ao iniciar, apagou as sugestões da IA já confirmadas. Minutos depois, Lucas decidiu que os registros de IA devem continuar no banco. | 6 sugestões confirmadas de 17 e 18/12/2026, com os itens que a IA propôs. As 6 refeições gravadas a partir delas continuaram intactas e marcadas como feitas com IA. Os contadores de uso eram todos de 17 e 18/12 e não foram apagados. Nada vazou. | `d16daf1`, enviado às 14h01 e no ar às 14h13, desfez a limpeza. Às 15h35, a contagem continuava em 6, então nada mais se perdeu no intervalo. O Atlas M0 não tem cópia de segurança, então as 6 sugestões não podem ser recuperadas. | Não exigida: perda pequena, sem vazamento e sem dano relevante, porque as refeições ficaram. |

## Pendências que dependem de Lucas

**Câmera em 20/12/2026** — A prévia é local e o acesso começa por ação da pessoa. A foto segue o mesmo caminho dos arquivos da galeria. A leitura de barras continua local e o plano exige autorização a cada envio. A política explica a captura. Mantida a versão 2 dos termos porque finalidade, operadores, transferências, direitos e retenção permanecem iguais. Sem novos registros para exportar ou excluir e sem nova decisão pendente.

**Vídeos em 19/12/2026** — Lucas aprovou o player dentro da ficha e o novo aceite. A política, o cadastro e a tela de aceite informam que a conexão com o YouTube só ocorre por escolha da pessoa. Nenhuma visualização, preferência ou coleção nova é gravada. A versão e a data de aceite seguem na conta, com a exportação e a exclusão já existentes. Não há mudança de cota, acesso a fichas ou registros de saúde.

O iframe usa apenas o ID público do catálogo e `playsinline=1`. A CSP da API e da Vercel permite quadros apenas em `https://www.youtube-nocookie.com/embed/`. O site mantém `Referrer-Policy: same-origin`. Somente o iframe usa `strict-origin-when-cross-origin` para informar a origem do site [como pede o YouTube](https://developers.google.com/youtube/terms/required-minimum-functionality), sem caminho, parâmetros, identificação da conta ou dados da ficha. Nenhum script do YouTube é adicionado à página do TatuFit.

**Revisão de 19/12/2026** — O chat mantém finalidade, operadores, transferências, direitos e prazo de guarda. Nenhuma decisão nova de privacidade pendente. A política e as telas de consentimento explicam o contexto das respostas, sem mudar a versão dos termos. A GroqCloud recebe os nomes e pesos da lista em revisão ou os dados nutricionais da estimativa avulsa. A API não reenvia mensagens nem fotos anteriores. O texto livre não tem campo de armazenamento. As descrições curtas dos itens continuam no JSON da sugestão, com as mesmas regras de exportação e exclusão. O teste com duas contas cobre isolamento, revogação e manutenção da sugestão confirmada. A Vercel passou a repetir também o cabeçalho `Cross-Origin-Resource-Policy` da API.

Lucas respondeu em 18/12/2026. Situação de cada uma:

1. **Exportar meus dados**: implementado ("implementar"). Botão "Baixar meus dados" na tela Conta (commit `6f0166f`).
2. **Alterar nome, e-mail e senha**: implementado ("Criar"). Na tela Conta, com a senha atual para e-mail e senha (`6f0166f`).
3. **Política de privacidade**: publicada em `/privacidade`, com o e-mail de contato escolhido por Lucas (`6f0166f`).
4. **Texto do consentimento**: Lucas pediu para conferir as regiões. O Atlas está em São Paulo. O Render não tem região no Brasil. O cadastro e a tela de termos novos citam os três operadores de hospedagem e a passagem por servidores fora do Brasil (`6f0166f`). O painel do Render, aberto por Lucas, mostrou a região Oregon (EUA), o que confere com o texto da política. Em 19/12, Lucas aprovou a versão 2 para explicar a conexão opcional com o YouTube e o possível tratamento fora do Brasil.
5. **Idade mínima**: só maiores de 18 ("aceitar só maior de 18"). Declaração no cadastro e no aceite dos termos, e quiz de 18 a 100 anos (`6f0166f` e `e18a274`).
6. **Prazo de guarda**: tudo fica até a exclusão da conta. Lucas escolheu primeiro a opção A (sugestões da IA apagadas ao gravar a refeição e contadores de uso após 30 dias, `2b7729a`) e, logo depois, decidiu: "não quero que os registros de IA sejam apagados, tem que continuar no banco". A limpeza foi desfeita em `d16daf1`, mas antes apagou 6 sugestões em produção (ver o registro de incidentes). Continua como antes: a sugestão pendente some ao descartar, ao pedir outra ou ao revogar a IA, e só a confirmada fica. Perguntado, Lucas manteve esse comportamento ("Deixar como está"). A política voltou ao texto anterior, ainda na versão 1.
7. **Senha mais forte**: Lucas respondeu "OK" às duas opções. Foi adotado o mínimo de 12 caracteres, que não envia dados a nenhum serviço novo. A comparação com senhas vazadas exigiria consultar um serviço externo e não foi feita (`6f0166f`).
8. **Sair**: encerra todos os aparelhos ("todos"). Foi implementado com uma versão de sessão gravada na conta, sem guardar cada sessão no banco (`6f0166f`).
9. **Repositório**: Lucas concordou ("ok") em voltar a privado. A mudança de visibilidade não foi feita, porque pode afetar o deploy do Render e da Vercel e é ação de Lucas no GitHub, ou de outro agente com o pedido expresso dele. O histórico não precisa ser reescrito (ver os riscos).

## Roteiro para cada mudança

Antes de entregar uma mudança que toque dados pessoais:

1. **Necessidade**: o dado novo é indispensável à finalidade? Prefira calcular no navegador, como o quiz.
2. **Base legal**: dado de saúde exige o consentimento do cadastro. Finalidade nova exige consentimento novo.
3. **Operador novo**: qualquer serviço externo novo entra na tabela de operadores, no texto do consentimento e na pendência 4.
4. **Isolamento**: toda consulta filtra pela conta logada (`UsuarioId`). Teste com duas contas.
5. **Exclusão e prazo**: coleção nova entra em `EndpointsConta.Excluir` e na lista de `TestesApi` que confere a exclusão completa. Defina o prazo de guarda no inventário. Apagar dados antes da exclusão da conta exige decisão de Lucas, que manteve os registros de IA no banco. Uma limpeza nova nunca vai para produção sem a confirmação dele, porque o Atlas M0 não tem cópia de segurança.
6. **Exibição**: nada de dados pessoais em URLs, logs, mensagens de erro ou `localStorage`.
7. **Cabeçalhos**: recurso externo novo (fonte, imagem, script, iframe) exige mudar a CSP nos dois lugares, `Servicos/Seguranca.cs` e `frontend/vercel.json`, e conferir no navegador.
8. **Política**: mudança de finalidade, operador, transferência ou direitos atualiza `/privacidade` e sobe a versão dos termos (seção "Política de privacidade e versões dos termos").
9. **Exportação**: dado novo da conta entra em `EndpointsConta.Exportar` e no teste da exportação.
10. **Documentar**: atualizar este arquivo, o inventário e a seção de pendências.
