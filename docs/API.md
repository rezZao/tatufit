# Contratos da API · TatuFit

Os caminhos das tabelas recebem o prefixo `/api`. A exceção é `GET /saude`, público e fora do grupo, que responde `ok`. O navegador usa o cookie HttpOnly de sessão. Apenas cadastro, entrada e saída estão abertos no grupo. Os demais recursos exigem autenticação.

Consulte [Contratos.cs](../backend/DoceControle.Api/Contratos.cs) e [api.ts](../frontend/src/api.ts) para os tipos completos. Os campos JSON usam camelCase. Os enums são strings. Datas têm formato `yyyy-MM-dd`, horários `HH:mm` e registros usam data e hora local do navegador sem conversão de fuso. Se uma data de consulta não puder ser lida, a API usa o dia do servidor.

## Meta de peso

`PUT /metas` aceita `metaPerda` no plano. O campo também aparece em `GET /metas` e nos planos incluídos em `GET /dia` e `GET /relatorio`. Exemplo de valor do campo em JSON.

```json
{ "quilos": 3.5, "inicio": "2026-12-18", "fim": "2027-01-19" }
```

- `quilos` é a quantidade a perder, de 0,1 a 100 kg, com até uma casa decimal. `fim` é a data escolhida no calendário, de 7 a 728 dias após `inicio`. Para compatibilidade, planos antigos podem enviar `semanas` de 1 a 104 no lugar de `fim`. Informar os dois campos ou omitir ambos retorna 400. O ritmo máximo aceito pela API é 0,9 kg por semana. `inicio` é uma data local entre 01/01/2000 e a data do plano. Dados fora desses limites retornam 400 antes da gravação.
- O documento `planos` mantém a meta embutida. Registros anteriores sem o campo continuam válidos. O envio substitui o plano do dia. Envie a meta existente para conservar a data original ou `null` para retirá-la. Omitir o campo também grava a versão sem meta.
- O servidor não recebe as medidas nem as respostas do quiz. As verificações que dependem dessas informações acontecem no navegador. A API também aceita metas manuais e não reproduz o cálculo do quiz.

## Metas em gramas e fibras

- O plano recebe e devolve `metaGorduraDia` (limite de 1 a 500 g) e `metaFibraDia` (meta de 1 a 200 g). Ambos aceitam `null`. O quiz calcula os valores no navegador e só o plano revisado é enviado. A leitura de documentos transcreve apenas os valores presentes.
- Alimentos e propostas aceitam `fibraPor100g` de 0 a 100 ou `null`. O código de barras usa `fiber_100g`. A sugestão da IA deve ser conferida. No item, `fibra` corresponde à quantidade consumida.
- Registros retornam `totalFibra`. A refeição agrupada, o dia e os dias do histórico e relatório retornam `fibraConsumida`. Esses totais representam a soma dos valores conhecidos. `fibraIncompleta` indica ausência de ao menos um dado, inclusive quando a soma é zero. O dia, o histórico e o relatório incluem `gorduraMeta` e `fibraMeta` do plano vigente.

## Conta

| Método e caminho | Entrada e efeito |
|---|---|
| `POST /conta/cadastro` | `nome`, `email`, `senha` (12 a 128 caracteres), `consentimentoDadosSaude`, `maiorDeIdade` e `versaoTermos` igual a `2`, além de `consentimentoIA`. Envie também `provedorIA` igual a `Groq` quando autorizar. Sem a maioridade, responde 400 `sem_maioridade`. Com outra versão dos termos, 400 `termos_desatualizados`. Cria a conta e inicia a sessão. |
| `POST /conta/entrar` | E-mail e senha. Inicia a sessão. Senhas antigas de 8 a 11 caracteres continuam entrando. |
| `POST /conta/sair` | Encerra o login em todos os aparelhos da conta: `VersaoSessao` sobe e os cookies emitidos antes passam a receber 401. |
| `GET /conta` | Perfil da conta, assinatura, `temPlanoAlimentar`, consentimento, cota e estado da IA. `termosPendentes` indica conta anterior à política atual, que precisa aceitar os termos. |
| `PUT /conta/consentimento-ia` | `consentir` booleano. Para aceitar, envie também `provedorIA` igual a `Groq`. Revogar descarta as sugestões pendentes. |
| `POST /conta/termos` | `versaoTermos` igual a `2`, `maiorDeIdade` e `consentimentoDadosSaude` verdadeiros. Grava a versão, a data do aceite e a da declaração de maioridade. |
| `PUT /conta/nome` | `nome` de 2 a 80 caracteres. |
| `PUT /conta/email` | `email` e `senha` atual. Senha errada: 403 `credenciais`, contada no bloqueio por e-mail. E-mail de outra conta: 409 `email_em_uso`. |
| `PUT /conta/senha` | `senhaAtual` e `novaSenha` (12 a 128 caracteres). Encerra o login dos outros aparelhos e renova o cookie deste. |
| `GET /conta/exportar` | Arquivo JSON para baixar (`Content-Disposition: attachment`) com conta, consentimentos, planos, refeições com nomes e totais, treinos, fichas, treino em andamento, alimentos próprios, sugestões da IA e contador de usos. Não inclui a senha nem a versão da sessão. |
| `POST /conta/excluir` | Confirma a senha, cancela a assinatura simulada se necessário, exclui os dados e encerra a sessão. |
| `POST /assinatura/assinar` e `POST /assinatura/cancelar` | Alternam a assinatura simulada. |

## Plano e acompanhamento

| Método e caminho | Entrada e efeito |
|---|---|
| `GET /metas?data=2026-12-17` | Plano vigente na data solicitada ou ausência de plano. |
| `PUT /metas` | Recebe os campos abaixo e devolve o plano gerado, com ID, vigência e distribuição por refeição. |
| `GET /dia?data=2026-12-17` | `planoAlimentar`, totais, refeições previstas, exemplos, outros registros e aviso de orientação. |
| `GET /historico?ate=2026-12-17&dias=7` | Lista de dias em ordem cronológica, incluindo dias sem registro e o último dia solicitado. |
| `GET /relatorio?ate=2026-12-17&dias=14` | Nome, intervalo, `planoAlimentarVigente` no último dia, resumo por dia e aviso. |

O intervalo da API é de um a 90 dias. Sem `dias`, a API considera sete. A tela de relatório inicia com 14.

### Exemplo de gravação de metas

Corpo fictício para `PUT /api/metas` com divisão automática.

```json
{
  "hoje": "2026-12-17",
  "metaCaloriasDia": 2000,
  "percentualTreino": 50,
  "limiteCarboDia": 150,
  "metaProteinaDia": null,
  "metaGorduraDia": 65,
  "metaFibraDia": 28,
  "metaPerda": null,
  "divisaoPersonalizada": false,
  "refeicoes": [
    { "nome": "Café da manhã", "horario": "07:00", "limiteCarbo": null },
    { "nome": "Almoço", "horario": "12:00", "limiteCarbo": null },
    { "nome": "Jantar", "horario": "19:00", "limiteCarbo": null }
  ]
}
```

O resultado tem 50 g por refeição. Com `divisaoPersonalizada` verdadeira, cada refeição precisa informar `limiteCarbo`. Os campos removidos na Etapa 1 estão no [histórico de alterações](HISTORICO.md).

Informe pelo menos um dos campos `metaCaloriasDia` e `limiteCarboDia`. Sem limite de carboidratos, envie `divisaoPersonalizada` falsa. O campo `percentualTreino` é opcional e só pode ser usado com kcal definidas. A faixa é inteira de 0 a 100.

O dia contém `caloriasConsumidas`, `treinos`, `ajusteTreino`, `metaFinal` e, quando há plano, `planoAlimentar.metaCaloriasDia` e `planoAlimentar.percentualTreino`. Histórico e relatório incluem consumo, ajuste e meta final por dia. Refeições planejadas usam `caloriasConsumidas`, registros usam `totalCalorias` e itens usam `calorias`.

## Treinos

| Método e caminho | Entrada e efeito |
|---|---|
| `GET /treinos/atividades` | Atividades e valores MET por intensidade. |
| `GET /dia?data=2026-12-17` | Inclui os treinos do usuário ordenados por horário, com ID, peso opcional e `caloriasAtivas`. |
| `POST /treinos` | Recebe o corpo abaixo. Retorna o treino salvo. |
| `PUT /treinos/{id}` | Substitui os dados de um treino próprio. Recalcula o gasto se estimado. |
| `DELETE /treinos/{id}` | Retorna 204. IDs inexistentes ou de outro usuário retornam 404 em edição e exclusão. |

```json
{
  "atividade": "Musculação",
  "intensidade": "Intensa",
  "dataHora": "2026-12-17T09:00:00",
  "minutos": 60,
  "pesoKg": 60,
  "caloriasInformadas": null
}
```

Para registrar o valor ativo de um dispositivo, envie `pesoKg` nulo e `caloriasInformadas` numérico, inclusive zero. Nesse modo o nome da atividade pode ser livre. A intensidade é `Leve`, `Moderada` ou `Intensa`. Os horários são locais, sem sufixo de fuso. Consulte o dia novamente após qualquer gravação.

### Fichas de musculação

Todas as operações exigem sessão autenticada e usam a conta do cookie.

| Operação | Contrato |
|---|---|
| `GET /fichas` | `exercicios` com código, nome, grupo, equipamento, termos de `busca` e ID de `video` opcional. Com ID válido, a interface carrega o player do YouTube somente a pedido. Sem ID, oferece pesquisa externa. Retorna também `fichas` com ID e plano, `sessao` ativa ou nula. |
| `POST /fichas` e `PUT /fichas/{id}` | Recebem o plano abaixo e respondem com `{id, plano}`. |
| `DELETE /fichas/{id}` | 204. Preserva a sessão em andamento e os treinos concluídos. |
| `POST /fichas/{id}/iniciar` | Sem corpo. Devolve `{id, inicioUtc, plano, series, versao}`. ID da sessão em GUID, início em UTC com Z, versão inicial zero. |
| `PUT /fichas/sessao/{id}` | Recebe a versão atual e todas as séries marcadas. Responde com a sessão atualizada e versão incrementada. Uma lista vazia desmarca todas. |
| `DELETE /fichas/sessao/{id}?versao=0` | Informe a versão atual. Descarta a sessão e responde 204. |
| `POST /treinos` | Para concluir, acrescente `sessaoId` e `versao` ao treino de musculação. A remoção da sessão e a gravação de `execucao` ocorrem na mesma transação. |

Exemplo de plano

```json
{"nome":"Treino A","exercicios":[{"codigo":"supino","series":3,"repeticoes":10,"cargaKg":12}]}
```

Exemplo de progresso

```json
{"versao":0,"series":[{"codigo":"supino","numero":1,"repeticoes":9,"cargaKg":12.5}]}
```

O diário devolve `execucao` nula para uma atividade avulsa ou `{nome, series}` para uma sessão concluída. A edição preserva as séries realizadas. Em caso de conflito, consulte novamente `GET /fichas` antes de continuar.

## Alimentos e refeições

| Método e caminho | Entrada e efeito |
|---|---|
| `GET /alimentos?busca=arroz&limite=12` | Pesquisa normalizada nos alimentos globais e próprios. A API aceita de 1 a 400 resultados e usa 20 por padrão. |
| `POST /alimentos` | Nome, categoria, macronutrientes, energia opcional em `caloriasPor100g`, porção, descrição, origem e código opcional. |
| `DELETE /alimentos/{id}` | Remove um alimento próprio sem uso. |
| `GET /alimentos/codigo/{codigo}` | Devolve um alimento existente ou uma proposta para conferir. |
| `POST /refeicoes` | `dataHora`, `refeicao`, `itens` e `sugestaoId` opcional. Cada item leva `alimentoId`, `quantidadeG` e `daSugestao`. Retorna registro e avisos. Com `sugestaoId`, a sugestão fica confirmada no banco e não pode gerar outra refeição. |
| `GET /refeicoes/{id}` | Busca o registro da pessoa autenticada com itens e totais. |
| `PUT /refeicoes/{id}` | Recebe a refeição completa e substitui os itens. |
| `DELETE /refeicoes/{id}` | Exclui o registro e seus itens. |

## IA

| Método e caminho | Entrada e efeito |
|---|---|
| `POST /ia/sugestoes/texto` | `descricao` da refeição. Retorna itens sugeridos para revisão. |
| `POST /ia/sugestoes/foto` | `imagemBase64` em JPEG, `descricao` opcional como legenda. Premium. |
| `POST /ia/sugestoes/{id}/responder` | Revisa a sugestão pendente da conta. Recebe `inicio` (quantidade de itens já incorporados), `quantidade` (itens em revisão), `descricao` e/ou `imagemBase64` (Premium). |
| `DELETE /ia/sugestoes/{id}?manter=N` | Descarta a pendência. Com `manter` positivo, preserva seus N primeiros itens e descarta somente o restante. |
| `POST /ia/alimentos/texto` | `descricao` do alimento. Retorna proposta de cadastro. |
| `POST /ia/alimentos/foto` | `imagemBase64` e `descricao` opcional. Premium. |
| `POST /ia/plano-alimentar` | `paginasBase64` com um a três JPEG em base64, até 4 MB no total após limpeza, e `confirmaEnvio` verdadeiro. Retorna `leitura` e `usosRestantes`. |

As rotas de sugestão por texto e foto aceitam `acrescentar` com o ID de uma pendência da conta para começar outra lista após adicionar a anterior. Retornam um novo ID e apenas os itens novos. Para responder à lista em revisão, use por exemplo `{"inicio":0,"quantidade":3,"descricao":"Era tilápia no lugar do frango"}`. A resposta mantém o ID e traz `alterada`, `usosRestantes` e a lista completa em revisão. Cada item traz `quantidadeG` e uma referência `posicaoAnterior` (a partir de 1) ou o objeto `novo` para inclusão ou troca. Itens removidos saem da lista. Uma referência inválida da IA resulta em 503 sem alterar a pendência nem consumir cota. Pendência ausente, alheia, confirmada ou incompatível com o trecho informado resulta em 409 `sugestao_invalida`.

As duas rotas de `/ia/alimentos` aceitam `anterior` opcional com nome, categoria, porção e valores por 100 g da última estimativa. O retorno é outra proposta e a criação ainda exige `POST /alimentos`.

O máximo por arquivo é 4 MiB depois de decodificar o Base64. Uma descrição de texto admite até 600 caracteres. O esquema do plano aceita meta de kcal, limite diário de carboidratos, proteína, refeições e observação. O saneador remove horários ou valores inválidos. Dados ausentes podem retornar nulos. A leitura não cria um plano.

A API só aceita imagens do plano. O navegador converte as páginas escolhidas antes da chamada. A cota da conta é consumida uma vez por leitura bem-sucedida. A indisponibilidade ou o limite da GroqCloud retorna 503, sem consumir uso da conta.

## Erros comuns

A resposta de erro da aplicação contém `mensagem` e pode incluir `codigo`. A autenticação e as rotas inexistentes também podem devolver respostas sem corpo.

| HTTP | Significado |
|---|---|
| 400 | Entrada inválida, consentimento obrigatório ausente, documento sem confirmação ou soma das refeições acima do limite. Também `sem_maioridade` e `termos_desatualizados`. |
| 401 | Sessão inválida, conta excluída, login encerrado por "sair" ou troca de senha em outro aparelho, ou credenciais incorretas. |
| 403 | Operação sem consentimento de IA, recurso premium ou senha incorreta na exclusão ou na troca de e-mail ou senha. Também `origem_invalida`, para pedidos que alteram dados vindos de outro site (`Sec-Fetch-Site` igual a `cross-site` ou `same-site`). |
| 404 | Rota ou registro não encontrado. |
| 409 | Sessão de treino já aberta, encerrada ou com versão desatualizada. E-mail ou nome de alimento já usado, ou alimento vinculado a uma refeição. |
| 413 | Corpo do pedido acima de 10 MB. |
| 429 | Limite diário da IA ou limite de entrada e cadastro atingido. A entrada e o cadastro compartilham dez tentativas por minuto por IP. Oito senhas erradas seguidas bloqueiam o e-mail por 15 minutos (`login_bloqueado`), mesmo sem conta, e a senha errada na exclusão e na troca de e-mail ou senha conta. A API toda aceita até 600 pedidos por minuto por IP. |
| 503 | IA desativada, falha do provedor ou consulta de produto indisponível. |

Todas as respostas levam cabeçalhos de segurança, e as de `/api` saem com `Cache-Control: no-store`. Detalhes em [LGPD.md](LGPD.md#segurança-arts-46-a-49).
