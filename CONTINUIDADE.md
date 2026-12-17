# Retomar o TatuFit em outro chat

**Atualizado em 17/12/2026. GroqCloud é a única IA. Há um único iniciador, Iniciar-TatuFit.cmd: cole a chave da Groq para ativar a IA ou pressione Enter com o campo vazio para iniciar sem IA. A chave é temporária e vale enquanto a janela estiver aberta. O antigo Ativar-GroqCloud.cmd foi removido porque abria uma segunda instância.**

**Próximo pedido de Lucas:** trocar o SQLite pelo MongoDB (Etapa 4) e depois publicar o site na web. Em 17/12/2026, Lucas decidiu: **migrar todos os registros atuais** do SQLite para o MongoDB, guardando o arquivo SQLite como backup; usar **MongoDB Atlas gratuito (M0)**, sem MongoDB local; publicar com **API no Render e páginas na Vercel**. O plano técnico aguarda a aprovação dele antes da programação.

**Trabalho em conjunto:** Lucas alterna entre Codex e Claude Code nesta mesma pasta. Ao terminar qualquer tarefa, atualize este arquivo e o [histórico](docs/HISTORICO.md) antes de encerrar. Ao começar, confira `git status` e `git log`, porque o outro agente pode ter deixado commits ou alterações.

Esta pasta é o projeto de trabalho. É um repositório Git local independente na branch `main`, iniciado a partir da cópia de referência do commit `ae7b53c`. A cópia original em Downloads fica preservada. Os commits locais não foram enviados a um servidor. Não é preciso importar o projeto de novo.

## Como retomar em um minuto

1. Abra no novo chat a pasta que contém este arquivo e `DoceControle.slnx`. Neste computador, ela fica em `C:\Users\Lucas\Documents\Codex\2026-12-17\new-chat\outputs\DoceControle`.
2. Cole o texto abaixo e acrescente seu pedido. Se o chat não tiver acesso à pasta local, envie uma cópia atualizada dos arquivos versionados junto com a documentação.
3. No repositório original, confira `git status --short --branch` e `git log -10 --oneline` antes de editar. Preserve mudanças locais ainda não registradas. O arquivo TatuFit.zip contém o código e os documentos da última entrega do TatuFit, sem a pasta `.git`. O histórico completo e o trabalho mais recente ficam no repositório local.

> Estou continuando o TatuFit, meu site de alimentação e treinos para uso pessoal e entre amigos. O antigo DoceControle é a origem técnica. Leia CONTINUIDADE.md, README.md, REFERENCIA.md e os documentos de docs/. Confira o estado do Git. Resuma o ponto atual, as decisões já tomadas e o que ainda depende de mim. Siga apenas a etapa que eu autorizar e mantenha a documentação atualizada.

## O que está pronto

- Site de alimentação geral com cadastro, login por cookie, consentimentos, metas por vigência, refeições, treinos, histórico e relatório.
- Metas pessoais manuais ou preenchidas com auxílio de foto/PDF de plano alimentar. A IA exige configuração e consentimento. O usuário revisa antes de salvar.
- Remoção da glicemia e dos lembretes de insulina, com registro da mudança de RN08 e RN15.
- Meta manual em kcal ou limite diário de carboidratos. Proteína opcional e fixa. Sem acompanhamento de tempo sem comer. Refeições e treinos independem da existência de um plano.
- Cálculo de kcal de alimentos, refeições e dia. Registro, edição e exclusão de atividades, com estimativa por MET ou kcal ativas informadas. Percentual de 0 a 100 por plano. Sem escolha, não há acréscimo. Banco local SQLite preservado.
- Marca TatuFit escolhida por Lucas. Entrada ilustrada, painel em duas colunas no desktop, menu inferior no celular e atalho de conta no avatar. A raiz e a solução mantêm o nome técnico DoceControle. A versão anterior pode ser consultada no commit `36b1c6f`.
- Build do backend e do frontend, testes locais com IA simulada e verificação no navegador. Consulte [VALIDACAO.md](docs/VALIDACAO.md) para saber o que foi testado e quais lacunas permanecem.

- Em Treinos, fichas reutilizáveis com [304 movimentos e 608 imagens](docs/EXERCICIOS.md), 16 links diretos e 288 buscas no YouTube, séries, repetições, carga e retomada. Finalizar gera um registro de musculação. Avisos sem faixa lateral.
- IA via GroqCloud. Consulte o [guia de ativação](README.md#ativar-a-groqcloud). O consentimento específico é obrigatório. O navegador converte até três páginas do PDF antes do envio. Os testes automatizados usam respostas simuladas. Veja o registro de validação para os limites da conferência.

## Decisões de Lucas

| Tema | Decisão válida |
|---|---|
| Escopo | Dieta geral, calorias, treinos vinculados à dieta e troca do banco. Sem quinta etapa nem funcionalidades extras por iniciativa própria. |
| Qualidade de vida | Melhorias pequenas de clareza, acessibilidade, navegação e prevenção de erros estão autorizadas quando necessárias. Registrar o motivo e validar. |
| Meta calórica | Oferecer tanto entrada manual quanto cálculo automático com dados do usuário. |
| Carboidratos | Limite opcional quando as calorias estiverem disponíveis. Manter o acompanhamento dos macronutrientes. |
| Treinos | O ajuste é direto e depende dos treinos realizados, da duração, da intensidade e do gasto. Editar ou excluir deve recalcular o dia. |
| Proteína | A meta permanece sob controle do usuário. O treino não a altera. |
| Banco | MongoDB Atlas gratuito (M0), decidido em 17/12/2026. Migrar todos os registros do SQLite atual e guardar o arquivo SQLite como backup. Conexão apenas por variável de ambiente. |
| Publicação | API no Render e páginas na Vercel, depois da troca do banco. Lucas cria as contas e informa as chaves só nos painéis. |
| Biblioteca e IA | Fichas com ilustrações e vídeos externos. Apenas GroqCloud na nuvem, sem modelo local ou provedor alternativo. Nenhuma chave pelo chat. |
| Identidade | TatuFit, com tatu como símbolo. Produto de uso pessoal e entre amigos, com eventual comercialização futura. Código, rotas e textos em português, identificadores C# sem acento. |

## Próximas etapas e decisões pendentes

### 2 · Complemento de calorias

A parte manual está disponível. **Antes de implementar a meta automática**, confirmar com Lucas dados de perfil, fórmula, objetivos e nível de atividade fora dos treinos. Evitar somar a mesma atividade duas vezes. Manter a escolha manual e a vigência por dia.

### 3 · Treinos implementados

Lucas escolheu controlar quanto do gasto entra na meta. O formulário admite porcentagens inteiras e deixa o campo vazio até haver escolha. Os exemplos de 50% e 100% são testes. Conferir [regras e fontes](docs/REGRAS.md) e [testes](docs/VALIDACAO.md). Não há alteração automática da meta de proteína.

A publicação para amigos, a disponibilidade comercial da marca e a validação profissional das estimativas ainda não foram realizadas. Não divulgar o endereço de localhost como acesso remoto.

### 4 · MongoDB

A proposta técnica é usar `MongoDB.Driver` para controlar documentos e operações atômicas diretamente. Planejar MongoDB local e Atlas com `Mongo__ConexaoUrl` e `Mongo__NomeBanco`. Coleções propostas para usuários, planos com metas embutidas, alimentos, refeições com itens embutidos, treinos com séries realizadas, fichas, sessões com controle de versão e limite de uma por conta, sugestões, usos de IA e chaves protegidas. Referenciar o usuário por ID. Prever índices por usuário e data, e-mail único, busca de alimentos e contador diário único.

Revisar IDs, datas, histórico nutricional, exclusão de conta, confirmação de sugestões, concorrência da cota, persistência e proteção das chaves de sessão. Atualizar Docker, Render, configuração, instruções locais e documentação. Testar reinício antes de considerar o banco pronto.

## Fluxo combinado

- Planejar antes de programar e aguardar aprovação da etapa. Perguntar quando faltar uma decisão funcional. Não iniciar etapas seguintes automaticamente.
- Trabalhar em commits pequenos. Não incluir senhas, chaves, strings de conexão, dados reais ou artefatos de build. Configurar segredos via ambiente. Não publicar nem fazer push sem pedido.
- Preservar cookie, consentimentos, limite diário de IA, aviso de orientação e referências das regras do TCC.
- Executar `dotnet build` e `npm --prefix frontend run build` sem erro. Executar os testes da etapa. Resumir mudanças, RNs afetadas e pendências.
- Atualizar este arquivo, o [histórico](docs/HISTORICO.md) e o [roteiro de validação](docs/VALIDACAO.md). Manter [README](README.md), [mapa técnico](REFERENCIA.md), [API](docs/API.md) e [regras](docs/REGRAS.md) alinhados ao código.

O histórico do Git recupera as mudanças do código. Estes documentos preservam o motivo das decisões, inclusive quando a conversa anterior não estiver disponível.
