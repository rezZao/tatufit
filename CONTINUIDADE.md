# Retomar o DoceControle em outro chat

**Última atualização em 17/12/2026. Etapa 1 concluída. A Etapa 2 ainda depende da aprovação de Lucas.**

Esta pasta é o projeto de trabalho. É um repositório Git local independente na branch `main`, iniciado a partir da cópia de referência do commit `ae7b53c`. A cópia original em Downloads fica preservada. Os commits locais não foram enviados a um servidor. Não é preciso importar o projeto de novo.

## Como retomar em um minuto

1. Abra no novo chat a pasta que contém este arquivo e `DoceControle.slnx`. Neste computador, ela fica em `C:\Users\Lucas\Documents\Codex\2026-12-17\new-chat\outputs\DoceControle`.
2. Cole o texto abaixo e acrescente seu pedido. Se o chat não tiver acesso à pasta local, envie uma cópia atualizada dos arquivos versionados junto com a documentação.
3. No repositório original, confira `git status --short --branch` e `git log -10 --oneline` antes de editar. Preserve mudanças locais ainda não registradas. O arquivo ZIP da Etapa 1 contém os arquivos versionados naquela entrega, sem a pasta `.git`. O histórico completo e o trabalho mais recente ficam no repositório local.

> Estou continuando o DoceControle, meu TCC. Leia CONTINUIDADE.md, README.md, REFERENCIA.md e os documentos de docs/. Confira o estado do Git. Resuma o ponto atual, as decisões já tomadas e o que ainda depende de mim. Siga apenas a etapa que eu autorizar e mantenha a documentação atualizada.

## O que está pronto

- Site de alimentação geral com cadastro, login por cookie, consentimentos, metas por vigência, refeições, intervalos sem comer, histórico e relatório.
- Metas pessoais manuais ou preenchidas com auxílio de foto/PDF de plano alimentar. A IA exige configuração e consentimento. O usuário revisa antes de salvar.
- Remoção da glicemia e dos lembretes de insulina, com registro da mudança de RN08 e RN15.
- Etapa intermediária com EF Core e SQLite. O limite diário de carboidratos **ainda é obrigatório para gerar o plano**. A proteína e o intervalo são opcionais. O registro de refeições funciona sem plano.
- Build do backend e do frontend, testes locais com IA simulada e verificação no navegador. Consulte [VALIDACAO.md](docs/VALIDACAO.md) para saber o que foi testado e quais lacunas permanecem.

## Decisões de Lucas

| Tema | Decisão válida |
|---|---|
| Escopo | Dieta geral, calorias, treinos vinculados à dieta e troca do banco. Sem quinta etapa nem funcionalidades extras por iniciativa própria. |
| Qualidade de vida | Melhorias pequenas de clareza, acessibilidade, navegação e prevenção de erros estão autorizadas quando necessárias. Registrar o motivo e validar. |
| Meta calórica | Oferecer tanto entrada manual quanto cálculo automático com dados do usuário. |
| Carboidratos | Limite opcional quando as calorias estiverem disponíveis. Manter o acompanhamento dos macronutrientes. |
| Treinos | O ajuste é direto e depende dos treinos realizados, da duração, da intensidade e do gasto. Editar ou excluir deve recalcular o dia. |
| Proteína | A meta permanece sob controle do usuário. O treino não a altera. |
| Banco | Implementar MongoDB somente depois dos treinos. Dados antigos de teste podem ser descartados, sem migração de SQLite. |
| Identidade | O nome atual é DoceControle. Código, rotas e textos em português, identificadores C# sem acento. |

## Próximas etapas e decisões pendentes

### 2 · Calorias

Adicionar kcal por 100 g ao catálogo, às entradas manuais, à IA e ao código de barras. Somar por item, refeição e dia. Exibir a meta diária, consumo e saldo em Hoje, Dieta, registro, histórico e relatório. Manter funções puras em `Dominio/Regras.cs`. Criar os testes unitários previstos em `backend/DoceControle.Tests` e incluir o projeto em `DoceControle.slnx`.

**Confirmar antes do cálculo automático** os dados de perfil necessários, a fórmula, o tratamento de atividade e objetivo e como evitar contabilizar duas vezes os treinos da Etapa 3. O uso de 4/4/9 como estimativa quando faltarem kcal foi proposto no plano. Ainda não há implementação. Definir o comportamento de divisão e exemplos quando o carboidrato estiver sem limite. Planejar a evolução do esquema SQLite, pois `EnsureCreated` não adiciona colunas ao banco existente.

### 3 · Treinos

Cadastrar atividade, duração, intensidade, data e horário. Permitir gasto informado ou estimado. Recalcular a meta do dia sem alterar a meta base. Hoje e Dieta devem mostrar base, ajuste e total. Manter um aviso de estimativa e a proteína inalterada. O espaço no menu que antes era clínico foi reservado no planejamento para Treinos.

**Pendente** definir a regra numérica de ajuste e a fonte dos parâmetros de gasto. MET × peso × tempo foi proposto. Lucas não escolheu um percentual fixo de reposição. Não presumir 50%, 100% ou um controle de percentual.

### 4 · MongoDB

A proposta técnica é usar `MongoDB.Driver` para controlar documentos e operações atômicas diretamente. Planejar MongoDB local e Atlas com `Mongo__ConexaoUrl` e `Mongo__NomeBanco`. Coleções propostas para usuários, planos com metas embutidas, alimentos, refeições com itens embutidos, treinos, sugestões, usos de IA e chaves protegidas. Referenciar o usuário por ID. Prever índices por usuário e data, e-mail único, busca de alimentos e contador diário único.

Revisar IDs, datas, histórico nutricional, exclusão de conta, confirmação de sugestões, concorrência da cota, persistência e proteção das chaves de sessão. Atualizar Docker, Render, configuração, instruções locais e documentação. Testar reinício antes de considerar o banco pronto.

## Fluxo combinado

- Planejar antes de programar e aguardar aprovação da etapa. Perguntar quando faltar uma decisão funcional. Não iniciar etapas seguintes automaticamente.
- Trabalhar em commits pequenos. Não incluir senhas, chaves, strings de conexão, dados reais ou artefatos de build. Configurar segredos via ambiente. Não publicar nem fazer push sem pedido.
- Preservar cookie, consentimentos, limite diário de IA, aviso de orientação e referências das regras do TCC.
- Executar `dotnet build` e `npm --prefix frontend run build` sem erro. Executar os testes da etapa. Resumir mudanças, RNs afetadas e pendências.
- Atualizar este arquivo, o [histórico](docs/HISTORICO.md) e o [roteiro de validação](docs/VALIDACAO.md). Manter [README](README.md), [mapa técnico](REFERENCIA.md), [API](docs/API.md) e [regras](docs/REGRAS.md) alinhados ao código.

O histórico do Git recupera as mudanças do código. Estes documentos preservam o motivo das decisões, inclusive quando a conversa anterior não estiver disponível.
