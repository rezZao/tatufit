# Regras de negócio e rastreabilidade

O TCC usa os identificadores encontrados em [Regras.cs](../backend/DoceControle.Api/Dominio/Regras.cs). Esta tabela conserva a numeração original. Regras sem identificador no código continuam sem numeração até uma decisão sobre a documentação acadêmica.

| Regra | Situação na Etapa 1 | Implementação e critério de aceitação |
|---|---|---|
| RN03 | Preservada | `DividirIgualmente` trunca cada parte em uma casa decimal. A soma das partes não supera o total. Na divisão personalizada, `DivisaoRespeitaLimite` aceita partes não negativas cuja soma cabe no limite. |
| RN05 | Preservada | `PorcoesDeExemplo` filtra alimentos por tipo de refeição e saldo de carboidratos. Escolhe um exemplo por categoria, prioriza o maior valor que cabe e usa a ordem do catálogo no desempate. Retorna até cinco. A tela Dieta exibe até quatro. |
| RN06 | Preservada | `Nutriente` calcula `quantidadeG × valorPor100g / 100`. A API soma os valores antes de arredondar os totais para uma casa decimal. |
| RN08 | Descontinuada | A antiga classificação de glicemia por faixa e os respectivos avisos saíram com os registros clínicos. Não há classificação substituta. O identificador permanece reservado no histórico. |
| RN15 | Adaptada | `Textos.NaoSubstituiOrientacao` e `Orientacao` mantêm o aviso de acompanhamento alimentar. O aviso do intervalo sem comer usa o limite definido pela pessoa. |

Esses exemplos são entradas de teste do software. Não representam metas recomendadas.

- Com 101 g e três refeições iguais, cada parte recebe 33,6 g. O total distribuído fica em 100,8 g. A aplicação não atribui o restante à última refeição.
- Uma porção de 50 g de um alimento com 28,1 g de carboidratos por 100 g resulta em 14,05 g antes do arredondamento.
- Cada exemplo de porção é uma alternativa individual. A soma de todos os exemplos pode superar o saldo.

## Metas e vigência

- O próprio usuário define as metas. A declaração de origem profissional foi removida. Isso não altera o consentimento para dados de saúde nem o de IA.
- Valores aceitos na Etapa 1 são de 1 a 1.000 g de carboidratos por dia, de 1 a 500 g de proteína quando informada e de 30 a 720 minutos para o intervalo opcional. São validações do formulário e da API.
- O plano aceita de uma a dez refeições com horários válidos e nomes distintos de até 40 caracteres. A comparação ignora caixa, acentos e espaços nas pontas. A API ordena por horário. A proteína é dividida igualmente se presente.
- Vale o plano mais recente cuja vigência começou até o dia consultado. Uma nova gravação na mesma data substitui a anterior em transação. Uma vigência posterior preserva as comparações anteriores.
- Registrar alimentos sem plano é permitido. Exceder o limite de uma refeição ou do dia gera aviso após salvar. O relatório apresenta o plano do último dia do período e os totais de cada dia com o respectivo limite.

## Tempo sem comer

| Estado | Critério |
|---|---|
| `SemLimite` | Não há plano com intervalo configurado. |
| `Aguardando` | Não há registros nem horário inicial alcançado. |
| `Contando` | O tempo parte da última refeição já registrada até o momento consultado ou do primeiro horário do plano. Exatamente no limite ainda está dentro do intervalo. |
| `Excedido` | O número de minutos completos supera o intervalo configurado. |
| `Encerrado` | A última refeição prevista já foi registrada e o acompanhamento do dia termina. |

O aviso visual aparece no site aberto. O som depende de interação prévia e a notificação depende da autorização do navegador. O recurso foi separado dos antigos lembretes de insulina.

## Refeições, alimentos e IA

- Uma refeição tem de 1 a 40 itens. Cada quantidade deve ser positiva e de até 5.000 g. A data do registro precisa ser a partir de 2000 e não pode superar o horário do servidor em mais de dois dias.
- Os três macronutrientes têm valores de 0 a 100 g por 100 g de alimento e soma máxima de 100,5 g por tolerância de arredondamento. A porção de referência é positiva e tem até 2.000 g.
- Cada usuário pode cadastrar até 300 alimentos. O nome deve ser distinto dos seus alimentos e da base. Alimentos próprios não entram nas porções de exemplo. Um alimento utilizado em refeições não pode ser removido isoladamente.
- O código de barras precisa ter dígito verificador válido e 8, 12, 13 ou 14 algarismos. O sistema acrescenta um zero à esquerda aos códigos de 12 algarismos para consulta.
- O cadastro exige consentimento de tratamento de dados de saúde. A IA tem consentimento separado e revogável. Ao revogá-lo, a API exclui sugestões pendentes. O registro manual continua disponível.
- A cota soma as operações de IA bem-sucedidas do mesmo usuário no dia do servidor. O plano gratuito permite cinco por padrão. Fotos de refeição e rótulo exigem Premium. A transcrição de plano não exige Premium e requer nova confirmação por envio.
- A IA preenche uma proposta revisável. A API preserva apenas uma sugestão de refeição pendente por pessoa. A confirmação de uma sugestão ocorre ao registrar a refeição. As metas importadas só são gravadas pelo envio do formulário.
- Assinaturas e cancelamentos são simulações sem cobrança.

## Próxima revisão

Na Etapa 2, registrar explicitamente como RN03 e RN05 passam a funcionar com carboidrato opcional e como RN06 passa a contemplar calorias. Não atribuir números de RN novos sem conferir a documentação do TCC. Consulte também o [roteiro de testes](VALIDACAO.md).
