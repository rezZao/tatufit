# Regras de negócio e rastreabilidade

Os identificadores históricos do DoceControle estão em [Regras.cs](../backend/DoceControle.Api/Dominio/Regras.cs). As regras novas de treino não receberam números acadêmicos.

| Regra | Situação atual | Implementação e critério de aceitação |
|---|---|---|
| RN03 | Adaptada | Sem limite diário de carboidratos, a divisão desse nutriente não se aplica. Com limite, `DividirIgualmente` trunca cada parte em uma casa decimal. A soma das partes não supera o total. Na divisão personalizada, `DivisaoRespeitaLimite` aceita partes não negativas cuja soma cabe no limite. |
| RN05 | Adaptada | Sem limite de carboidratos, não são gerados exemplos baseados no saldo. `PorcoesDeExemplo` filtra alimentos por tipo de refeição e saldo de carboidratos. Escolhe um exemplo por categoria, prioriza o maior valor que cabe e usa a ordem do catálogo no desempate. Retorna até cinco. A tela Dieta exibe até quatro. |
| RN06 | Ampliada | Inclui kcal por alimento, item, refeição e dia. `Nutriente` calcula `quantidadeG × valorPor100g / 100`. A API soma os valores antes de arredondar os totais para uma casa decimal. |
| RN08 | Descontinuada | A antiga classificação de glicemia por faixa e os respectivos avisos saíram com os registros clínicos. Não há classificação substituta. O identificador permanece reservado no histórico. |
| RN15 | Adaptada | `Textos.NaoSubstituiOrientacao` e `Orientacao` mantêm o aviso de acompanhamento alimentar. O aviso de tempo sem comer foi retirado. O aviso de orientação continua visível. |

Esses exemplos são entradas de teste do software. Não representam metas recomendadas.

- Com 101 g e três refeições iguais, cada parte recebe 33,6 g. O total distribuído fica em 100,8 g. A aplicação não atribui o restante à última refeição.
- Uma porção de 50 g de um alimento com 28,1 g de carboidratos por 100 g resulta em 14,05 g antes do arredondamento.
- Cada exemplo de porção é uma alternativa individual. A soma de todos os exemplos pode superar o saldo.

## Metas e vigência

- O próprio usuário define as metas. A declaração de origem profissional foi removida. Isso não altera o consentimento para dados de saúde nem o de IA.
- Informe calorias de 1 a 50.000 kcal ou carboidratos de 1 a 1.000 g por dia, ou ambos. A proteína, se informada, vai de 1 a 500 g. São limites técnicos de entrada.
- O plano aceita de uma a dez refeições com horários válidos e nomes distintos de até 40 caracteres. A comparação ignora caixa, acentos e espaços nas pontas. A API ordena por horário. A proteína é dividida igualmente se presente.
- Vale o plano mais recente cuja vigência começou até o dia consultado. Uma nova gravação na mesma data substitui a anterior em transação. Uma vigência posterior preserva as comparações anteriores.
- Registrar alimentos sem plano é permitido. Exceder o limite de uma refeição ou do dia gera aviso após salvar. O relatório apresenta o plano do último dia do período e os totais de cada dia com o respectivo limite.

## Energia dos alimentos e treinos

- Use kcal por 100 g do rótulo ou informadas pelo usuário quando disponíveis. Sem esse valor, inclusive no catálogo inicial, estime `4 × carboidratos + 4 × proteínas + 9 × gorduras` em gramas por 100 g. A estimativa não considera outros componentes energéticos. Referência dos fatores gerais de Atwater na [FAO, tabela 4.1-1](https://www.fao.org/4/i3089e/i3089e.pdf#page=19).
- Para gasto informado, use diretamente as kcal ativas. Para estimar, aplique `(MET − 1) × peso em kg × minutos / 60`. O desconto de 1 MET é uma decisão do produto para excluir a parcela de repouso. Os METs são médias de referência para adultos e não medem o gasto individual. Consulte a [definição no Compêndio de Atividades Físicas](https://pacompendium.com/).
- A duração aceita vai de 1 a 1.440 minutos. No modo estimado, o peso é positivo e até 1.000 kg. O gasto ativo manual admite de 0 a 50.000 kcal. Limites de validação não indicam valores de saúde recomendados.
- O gasto ativo de cada registro é salvo com uma casa decimal. A soma do dia é multiplicada pelo percentual vigente e dividida por 100. O ajuste é arredondado para uma casa decimal e somado à base. A meta final também usa uma casa. Sem percentual ou com 0%, o ajuste é zero. Sem base, a meta final é nula. A proteína não muda. O treino pertence à data local do início.
- As opções de intensidade são aproximações em torno de atividades do [Compêndio de 2024](https://pacompendium.com/). Os códigos abaixo identificam os valores escolhidos. Revisar estimativas e condições de uso antes de eventual comercialização.

| Atividade | Leve | Moderada | Intensa |
|---|---|---|---|
| [Caminhada](https://pacompendium.com/walking/) | 2,8 · 17152 | 3,8 · 17190 | 4,8 · 17200 |
| [Corrida](https://pacompendium.com/running/) | 6,5 · 12028 | 8,5 · 12030 | 11 · 12070 |
| [Ciclismo](https://pacompendium.com/bicycling/) | 4 · 01010 | 8 · 01030 | 10 · 01040 |
| [Musculação](https://pacompendium.com/conditioning-exercise/) | 3 · 02056 | 3,5 · 02054 | 6 · 02050 |

## Refeições, alimentos e IA

- Uma refeição tem de 1 a 40 itens. Cada quantidade deve ser positiva e de até 5.000 g. A data do registro precisa ser a partir de 2000 e não pode superar o horário do servidor em mais de dois dias.
- Os três macronutrientes têm valores de 0 a 100 g por 100 g de alimento e soma máxima de 100,5 g por tolerância de arredondamento. A porção de referência é positiva e tem até 2.000 g.
- Cada usuário pode cadastrar até 300 alimentos. O nome deve ser distinto dos seus alimentos e da base. Alimentos próprios não entram nas porções de exemplo. Um alimento utilizado em refeições não pode ser removido isoladamente.
- O código de barras precisa ter dígito verificador válido e 8, 12, 13 ou 14 algarismos. O sistema acrescenta um zero à esquerda aos códigos de 12 algarismos para consulta.
- O cadastro exige consentimento de tratamento de dados de saúde. A IA tem consentimento separado e revogável. Ao revogá-lo, a API exclui sugestões pendentes. O registro manual continua disponível.
- A cota soma as operações de IA bem-sucedidas do mesmo usuário no dia do servidor. O plano gratuito permite cinco por padrão. Fotos de refeição e rótulo exigem Premium. A transcrição de plano não exige Premium e requer nova confirmação por envio.
- A IA preenche uma proposta revisável. A API preserva apenas uma sugestão de refeição pendente por pessoa. A confirmação de uma sugestão ocorre ao registrar a refeição. As metas importadas só são gravadas pelo envio do formulário.
- Assinaturas e cancelamentos são simulações sem cobrança.

Consulte o [roteiro de testes](VALIDACAO.md) antes de alterar as regras.
