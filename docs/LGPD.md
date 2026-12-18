# LGPD e segurança do TatuFit

Avaliação técnica feita pelo Claude Code em 18/12/2026, a pedido de Lucas ("preciso da skill de lgpd, e deixar o site muito seguro"). **Não é parecer jurídico.** Antes de abrir o site a mais pessoas ou de comercializar, revisar com um advogado de proteção de dados. As citações são da Lei nº 13.709/2018 (LGPD) e de resoluções da ANPD; conferir se continuam vigentes.

Use este documento ao mudar qualquer coisa que colete, guarde, mostre ou envie dados pessoais. A skill local `.claude/skills/lgpd` (só no computador de Lucas, a pasta `.claude` não é versionada) aplica este roteiro no Claude Code; o Codex deve segui-lo pela indicação no [AGENTS.md](../AGENTS.md).

## Quando a lei se aplica

- A LGPD não se aplica ao tratamento feito por pessoa natural para fins exclusivamente particulares e não econômicos (art. 4º, I). Enquanto só Lucas usa, o TatuFit está nessa exceção.
- Com contas de amigos, os dados são de terceiros. Com a comercialização prevista, há fim econômico. **Tratar como se a lei já se aplicasse.**
- Lucas é o controlador (art. 5º, VI). MongoDB Atlas, Render, Vercel e GroqCloud atuam como operadores (art. 5º, VII).
- Dados de refeições, metas, treinos e peso são dados referentes à saúde, portanto **sensíveis** (art. 5º, II). A base legal é o consentimento específico e destacado (art. 11, I), que o cadastro já exige em separado.
- Encarregado: a Resolução CD/ANPD nº 2/2022 dispensa agentes de pequeno porte de indicar encarregado, mas exige um canal de comunicação com o titular. A dispensa não vale para tratamento de alto risco, e dados sensíveis são um dos critérios. Enquanto o uso for restrito a amigos, provavelmente não há larga escala. Reavaliar antes de comercializar.

## Inventário de dados (art. 37)

| Dado | Onde fica | Categoria | Finalidade | Base legal | Guardado até |
|---|---|---|---|---|---|
| Nome, e-mail, hash da senha (PBKDF2 do ASP.NET Identity) | `usuarios` | Pessoal | Conta e login | Execução do serviço pedido pelo titular (art. 7º, V) | Exclusão da conta |
| Datas dos consentimentos (saúde e GroqCloud) | `usuarios` | Pessoal | Provar o consentimento (art. 8º, § 2º) | Obrigação do controlador | Exclusão da conta |
| Plano (gratuito ou premium) | `usuarios` | Pessoal | Liberar recursos | Art. 7º, V | Exclusão da conta |
| Metas de calorias, macronutrientes, fibras e perda de peso (quilos e datas) | `planos` | Sensível (saúde) | Montar a dieta e o painel | Consentimento específico (art. 11, I) | Exclusão da conta |
| Refeições: alimentos, quantidades, horários | `refeicoes` | Sensível | Diário, histórico e relatório | Art. 11, I | Exclusão da conta |
| Treinos, fichas e sessões: atividade, duração, intensidade, peso corporal, kcal | `treinos`, `fichas`, `sessoesTreino` | Sensível | Ajustar a meta do dia | Art. 11, I | Exclusão da conta |
| Alimentos cadastrados pelo usuário | `alimentos` | Pessoal | Registro de refeições | Art. 11, I | Exclusão da conta |
| Itens sugeridos pela IA (sem o texto livre e sem a foto) | `sugestoesIA` | Sensível | Confirmar a refeição sugerida | Art. 11, I | Exclusão da conta. As pendentes somem ao revogar a IA |
| Contador diário de uso da IA | `usosIA` | Pessoal | Cota diária | Art. 7º, V | Exclusão da conta |
| Respostas do quiz (idade, altura, peso, atividade, condições de cuidado) | Só no navegador | Sensível | Sugerir metas | Art. 11, I | Não chegam ao servidor. Só o plano confirmado é gravado |
| Fotos de refeição, rótulo e páginas do plano alimentar | Memória da API | Sensível | Leitura pela IA | Art. 11, I, com confirmação a cada plano | Não são gravadas. O EXIF/GPS é removido antes do envio |
| Cookie `dococontrole.sessao` | Navegador | Identificador | Manter o login | Necessário ao serviço | 60 min sem uso |
| E-mail ou endereço IP com tentativas de login | Memória da API | Pessoal | Barrar tentativa de senha (art. 46) | Legítimo interesse em segurança (art. 7º, IX) | Até 15 min, some ao reiniciar |
| Tema claro ou escuro | `localStorage` | Preferência | Aparência | Necessário ao serviço | Até limpar o navegador |

Não há análise de uso, publicidade, rastreadores ou cookies de terceiros. O registro (log) da API fica no nível Warning e não grava conteúdo de refeições, e-mails nem endereços IP.

## Operadores e transferência internacional (art. 33)

| Operador | Recebe | Observação |
|---|---|---|
| MongoDB Atlas (M0) | Todos os dados da tabela acima | Conferir a região do cluster no painel do Atlas |
| Render | Todo pedido à API, em trânsito e em memória | Conferir a região do serviço |
| Vercel | Páginas e todo pedido à API, no repasse de `/api` | Os dados passam pela Vercel em trânsito |
| GroqCloud | Descrição, foto ou páginas do plano e o catálogo de alimentos do usuário, só com consentimento | Habilitar Zero Data Retention ([README](../README.md#ativar-a-groqcloud)) |
| Open Food Facts | Só o número do código de barras | Sem dado pessoal |
| YouTube | Nada é enviado pelo TatuFit | O link abre em outra aba. A partir daí vale a política do YouTube |

Se algum desses serviços guardar dados fora do Brasil, há transferência internacional. O art. 33 admite, entre outras hipóteses, cláusulas-padrão contratuais (Resolução CD/ANPD nº 19/2024) ou consentimento específico e destacado para a transferência (art. 33, VIII). **O consentimento do cadastro hoje não cita esses operadores nem a transferência.** Ver a pendência 4.

## Direitos do titular (art. 18)

| Direito | Situação |
|---|---|
| Confirmação e acesso (I, II e art. 19) | Parcial. O usuário vê os próprios dados nas telas, mas não há um relatório único com tudo |
| Correção (III) | Parcial. Metas, refeições, treinos e fichas são editáveis. **Nome, e-mail e senha não têm tela de alteração** |
| Anonimização, bloqueio ou eliminação de excesso (IV) | Não se aplica hoje: não há dado coletado além do necessário |
| Portabilidade (V) | **Ausente.** Não há exportação |
| Eliminação (VI) | Atendido. "Excluir conta e dados" apaga todas as coleções da conta na hora, e o cookie de outros aparelhos deixa de valer |
| Informação sobre compartilhamento (VII) | Parcial. A GroqCloud é informada. Atlas, Render e Vercel não aparecem para o usuário |
| Informação sobre não consentir (VIII) | Atendido. O cadastro explica que a IA é opcional e que o registro manual continua |
| Revogação do consentimento (IX e art. 8º, § 5º) | Atendido. A IA é revogável na conta. O consentimento de saúde é revogado pela exclusão, que é gratuita e imediata |

## Segurança (arts. 46 a 49)

Medidas já existentes: senha com hash PBKDF2, cookie HttpOnly e SameSite=Strict (Secure fora do localhost), HTTPS com HSTS na hospedagem, sessão de 60 min, isolamento de todas as consultas pela conta logada, segredos só em variáveis de ambiente, EXIF removido das fotos, cota atômica da IA e limite de 10 tentativas de entrada por minuto por endereço.

Acrescentadas em 18/12/2026 (commits `b443b5c` e `07ba057`), sem mudar regras de negócio:

- **Cabeçalhos** na API (`Servicos/Seguranca.cs`) e na Vercel (`frontend/vercel.json`): política de conteúdo (CSP) que só aceita o próprio site, `frame-ancestors 'none'` e `X-Frame-Options: DENY` contra moldura, `nosniff`, `Referrer-Policy: same-origin`, `Permissions-Policy` sem câmera, microfone ou localização e `Cross-Origin-Opener-Policy`. A CSP permite `wasm-unsafe-eval` por causa da leitora de código de barras e `blob:` para o worker do PDF.js.
- **Sem cache** (`Cache-Control: no-store`) nas respostas da API, por conterem dados de saúde.
- **Origem do pedido**: pedidos que alteram dados com `Sec-Fetch-Site` igual a `cross-site` ou `same-site` recebem 403 (`origem_invalida`). Complementa o SameSite=Strict.
- **Tentativas de senha por e-mail**: 8 erros seguidos bloqueiam o e-mail por 15 min (429, `login_bloqueado`), inclusive para e-mails sem conta, para não revelar quais existem. O login de um e-mail sem conta confere um hash fictício e leva o mesmo tempo. A senha errada ao excluir a conta conta como tentativa. Configurável por `Seguranca__TentativasLogin` e `Seguranca__MinutosBloqueioLogin`.
- **Conta excluída**: cada pedido confere se a conta ainda existe. Antes, outro aparelho conectado podia continuar gravando por até 60 min e deixar dados órfãos.
- **Limites**: corpo de até 10 MB (413 acima disso), 600 pedidos por minuto por endereço na API (`Seguranca__RequisicoesPorMinuto`) e sem o cabeçalho `Server`.
- **Dependências**: `npm audit --omit=dev` e `dotnet list package --vulnerable --include-transitive` sem vulnerabilidades conhecidas em 18/12/2026.

### Riscos conhecidos e não resolvidos

- O **repositório do GitHub está público** e o histórico tem o e-mail pessoal de Lucas como autor. Não há segredos nem dados de saúde nele (conferido em 17/12/2026), mas a decisão de voltar a privado é de Lucas.
- O Render gratuito exige liberar `0.0.0.0/0` no Atlas. A proteção do banco depende só do usuário e da senha da conexão. Use uma senha longa e um usuário do banco com acesso apenas ao banco `tatufit`.
- A API confia em qualquer `X-Forwarded-For`. Quem chamar o Render direto pode trocar o endereço informado e escapar do limite por IP. O bloqueio por e-mail não depende do endereço e continua valendo.
- Sair da conta apaga o cookie do navegador, mas um cookie copiado antes continua válido por até 60 min de uso. Revogar no servidor exige guardar as sessões. Ver a pendência 8.
- As chaves do cookie ficam sem criptografia adicional na coleção `chavesSessao`. Quem lê o banco já tem os dados. O ganho seria pequeno.
- A senha exige só 8 caracteres e não é comparada com listas de senhas vazadas.
- Não há registro de incidentes nem alerta de acesso indevido.

## Incidente de segurança (art. 48)

Se houver suspeita de vazamento (senha do Atlas exposta, chave da Groq publicada, acesso estranho):

1. Trocar na hora a senha do usuário do Atlas e atualizar `Mongo__ConexaoUrl` no Render e no Windows. Revogar a chave da Groq e gerar outra.
2. Apagar a coleção `chavesSessao` para encerrar todas as sessões. Todos terão de entrar de novo.
3. Anotar o que aconteceu, quando, quais dados e quantas contas foram afetados e o que foi feito.
4. Se houver risco ou dano relevante aos titulares (dados de saúde costumam ser), comunicar a ANPD e os titulares. A Resolução CD/ANPD nº 15/2024 fixa 3 dias úteis a partir do conhecimento. Conferir os prazos diferenciados de agentes de pequeno porte.

## Pendências que dependem de Lucas

Mudam telas, textos jurídicos ou regras. Nenhuma foi implementada.

1. **Exportar meus dados** (acesso e portabilidade, art. 18, II e V): botão em Conta que baixa um arquivo JSON com conta, metas, refeições, treinos, fichas e alimentos próprios.
2. **Alterar nome, e-mail e senha** (correção, art. 18, III).
3. **Política de privacidade** pública (art. 9º): controlador, canal de contato, finalidades, operadores, transferência internacional, prazo de guarda e direitos. Precisa de um e-mail de contato escolhido por Lucas.
4. **Texto do consentimento**: citar Atlas, Render e Vercel e a transferência internacional, ou adotar cláusulas-padrão. Confirmar antes as regiões do Atlas e do Render.
5. **Idade mínima** (art. 14): o cadastro não pergunta a idade e o quiz aceita menores de 18 anos. Decidir entre restringir a maiores de 18 ou seguir as regras de adolescentes, e de crianças com consentimento dos pais.
6. **Prazo de guarda**: definir o que fazer com contas inativas, sugestões confirmadas e contadores de uso antigos.
7. **Senha mais forte**: 12 caracteres ou conferência com listas de senhas vazadas.
8. **Revogação de sessão no servidor**: sair encerra só aquele aparelho ou todos? Exige guardar as sessões no banco.
9. **Repositório**: voltar o GitHub a privado e decidir sobre o e-mail pessoal no histórico.

## Roteiro para cada mudança

Antes de entregar uma mudança que toque dados pessoais:

1. **Necessidade**: o dado novo é indispensável à finalidade? Prefira calcular no navegador, como o quiz.
2. **Base legal**: dado de saúde exige o consentimento do cadastro. Finalidade nova exige consentimento novo.
3. **Operador novo**: qualquer serviço externo novo entra na tabela de operadores, no texto do consentimento e na pendência 4.
4. **Isolamento**: toda consulta filtra pela conta logada (`UsuarioId`). Teste com duas contas.
5. **Exclusão**: coleção nova entra em `EndpointsConta.Excluir` e na lista de `TestesApi` que confere a exclusão completa.
6. **Exibição**: nada de dados pessoais em URLs, logs, mensagens de erro ou `localStorage`.
7. **Cabeçalhos**: recurso externo novo (fonte, imagem, script, iframe) exige mudar a CSP nos dois lugares, `Servicos/Seguranca.cs` e `frontend/vercel.json`, e conferir no navegador.
8. **Documentar**: atualizar este arquivo, o inventário e a seção de pendências.
