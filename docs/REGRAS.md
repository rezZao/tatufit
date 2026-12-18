# Regras de negócio e rastreabilidade

Os identificadores históricos do DoceControle estão em [Regras.cs](../backend/DoceControle.Api/Dominio/Regras.cs). As regras novas de treino não receberam números acadêmicos.

| Regra | Situação atual | Implementação e critério de aceitação |
|---|---|---|
| RN03 | Adaptada | Sem limite diário de carboidratos, a divisão desse nutriente não se aplica. Com limite, `DividirIgualmente` trunca cada parte em uma casa decimal. A soma das partes não supera o total. Na divisão personalizada, `DivisaoRespeitaLimite` aceita partes não negativas cuja soma cabe no limite. |
| RN05 | Adaptada | Sem limite de carboidratos, não são gerados exemplos baseados no saldo. `PorcoesDeExemplo` filtra alimentos por tipo de refeição e saldo de carboidratos. Escolhe um exemplo por categoria, prioriza o maior valor que cabe e usa a ordem do catálogo no desempate. Retorna até cinco. A tela Dieta exibe até quatro. |
| RN06 | Ampliada | Inclui kcal e fibras por alimento, item, refeição e dia. Valores de fibras ausentes sinalizam total parcial. `Nutriente` calcula `quantidadeG × valorPor100g / 100`. A API soma os valores antes de arredondar os totais para uma casa decimal. |
| RN08 | Descontinuada | A antiga classificação de glicemia por faixa e os respectivos avisos saíram com os registros clínicos. Não há classificação substituta. O identificador permanece reservado no histórico. |
| RN15 | Adaptada | `Textos.NaoSubstituiOrientacao` e `Orientacao` mantêm o aviso de acompanhamento alimentar. O aviso de tempo sem comer foi retirado. O aviso de orientação continua visível. |

Esses exemplos são entradas de teste do software. Não representam metas recomendadas.

- Com 101 g e três refeições iguais, cada parte recebe 33,6 g. O total distribuído fica em 100,8 g. A aplicação não atribui o restante à última refeição.
- Uma porção de 50 g de um alimento com 28,1 g de carboidratos por 100 g resulta em 14,05 g antes do arredondamento.
- Cada exemplo de porção é uma alternativa individual. A soma de todos os exemplos pode superar o saldo.

## Metas e vigência

- O próprio usuário define as metas. A declaração de origem profissional foi removida. Isso não altera o consentimento para dados de saúde nem o de IA.
- Informe calorias de 1 a 50.000 kcal ou carboidratos de 1 a 1.000 g por dia, ou ambos. Os campos opcionais admitem de 1 a 500 g para proteínas e gorduras e de 1 a 200 g para fibras. São limites técnicos de entrada.
- O plano aceita de uma a dez refeições com horários válidos e nomes distintos de até 40 caracteres. A comparação ignora caixa, acentos e espaços nas pontas. A API ordena por horário. A proteína é dividida igualmente se presente.
- Vale o plano mais recente cuja vigência começou até o dia consultado. Uma nova gravação na mesma data substitui a anterior em transação. Uma vigência posterior preserva as comparações anteriores.
- Registrar alimentos sem plano é permitido. Exceder o limite de uma refeição ou do dia gera aviso após salvar. O relatório apresenta o plano do último dia do período e os totais de cada dia com o respectivo limite.

## Quiz de metas

Decisões de Lucas em 17/12/2026. O quiz só preenche o formulário de Metas, e nada é salvo até o envio do formulário. As respostas (sexo, idade, altura, peso) não vão para o banco. O cálculo fica em [calculoMetas.ts](../frontend/src/paginas/calculoMetas.ts).

- Perguntas: objetivo, sexo biológico, idade, altura, peso, rotina sem os treinos, se quer limite de carboidratos, número de refeições e situações de cuidado. Limites de entrada: idade de 14 a 100 anos, altura de 120 a 230 cm e peso de 30 a 300 kg.
- Gasto em repouso pela equação de Mifflin-St Jeor (1990): `10 × peso + 6,25 × altura − 5 × idade`, com +5 para o sexo masculino e −161 para o feminino. O gasto diário multiplica esse valor por 1,2 (pouco ativo), 1,375 (levemente ativo), 1,55 (ativo) ou 1,725 (muito ativo). A rotina exclui os treinos, que continuam entrando pela porcentagem de ajuste.
- Meta base: o gasto diário × 0,8 para perder, × 1 para manter e × 1,1 para ganhar, arredondado à dezena de kcal.
- Proteína: 1,6 g por kg para perder ou ganhar e 1,2 g por kg para manter, arredondada ao grama e limitada a 500 g. *Valores escolhidos pelo agente dentro da opção aprovada; revisar com Lucas.*
- Fibras em gramas por dia seguem a estimativa `max(25, arredondar(kcal base × 14 / 1.000))`. O aplicativo usa a densidade das [DRIs do Canadá](https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/dietary-reference-intakes/tables/reference-values-macronutrients.html) e o mínimo de fibras naturalmente presentes nos alimentos indicado pela [OMS](https://www.who.int/news/item/17-07-2023-who-updates-guidelines-on-fats-and-carbohydrates). O cadastro registra fibras totais e não distingue a origem.
- Para distribuir a energia, subtraia `4 × proteína em gramas` da meta base. Reserve inicialmente 45% da base para carboidratos. Atribua o saldo às gorduras até 30% da base e passe eventual excedente aos carboidratos. Divida por 9 e 4 kcal/g, respectivamente, arredondando ao grama. A pergunta sobre carboidratos controla se o limite fica preenchido. Ao aplicá-lo, a divisão volta a ser igualitária.
- Se as gorduras ficarem abaixo de 20% (25% em menores de 18 anos), ou os carboidratos acima de 65% ou 1.000 g, os dois limites ficam em branco com aviso para revisão. As faixas são referências para a estimativa, com teto de 30% inspirado na orientação da OMS para adultos. A combinação das regras é uma escolha do aplicativo. Confira os resultados com um profissional, sobretudo em casos sensíveis.
- Exemplo de teste com base de 1.730 kcal e 112 g de proteínas. O quiz sugere 195 g de carboidratos, 56 g de gorduras e 25 g de fibras. As metas são editáveis. Seguir o quiz não altera retroativamente metas antigas.
- Refeições: manter as do formulário ou trocar por 3 a 6 refeições com nomes e horários padrão, editáveis.
- Menores de 18 anos, gestação ou amamentação, condição de saúde em acompanhamento e histórico de transtorno alimentar não bloqueiam o cálculo. Cada caso mostra um aviso para validar as metas com um profissional. Metas abaixo de 1.200 kcal também mostram aviso. O aviso de orientação (RN15) continua no topo da página.

## Fibras no catálogo

O catálogo usa gramas por 100 g de parte comestível, com uma casa decimal. Os valores são aproximações de preparações comuns e podem variar por cultivar, marca e receita. A porção consumida usa a mesma regra proporcional dos demais nutrientes (RN06). A fibra não soma energia adicional ao cálculo 4/4/9.

- Fonte principal na [TACO da Unicamp, 4ª edição, tabela 1](https://nepa.unicamp.br/wp-content/uploads/sites/27/2023/10/taco_4_edicao_ampliada_e_revisada.pdf). Exemplos usados para nomes genéricos incluem arroz tipo 1, farinha de mandioca crua, pipoca com óleo, torrada de pão francês, maçã Fuji com casca, laranja pera, mamão Formosa, manga Palmer, uva Itália, goiaba vermelha com casca, pera Williams, tangerina Poncã, alface crespa, abóbora cabotiá e couve-manteiga refogada. Traços foram arredondados a zero. Para alimentos de origem animal foram consideradas versões simples, sem acompanhamentos ou fibras adicionadas.
- A [TBCA da USP](https://www.tbca.net.br/) complementa macarrão de trigo refinado cozido sem óleo e sal, milho (BRC0176A), tapioca (BRC0906B), pão branco (BRC0003A), bolo inglês simples (BRC1034A), purê com água (BRD0143B), inhame (BRC0046B), grão-de-bico (BRC0017T), ervilha (BRC0075T), vagem (25T), quiabo (BRC0055B) e geleia caseira de uva (BRC0221C).
- O produto cadastrado pela pessoa pode ter valor desconhecido. Os totais somam apenas as fibras conhecidas. Sem quantidade positiva conhecida e com informação ausente, a interface mostra "Sem dados". Uma fonte incompleta aparece no detalhamento. Os itens exibidos têm arredondamento individual e a soma pode diferir em décimos do total.

## Energia dos alimentos e treinos

- Use kcal por 100 g do rótulo ou informadas pelo usuário quando disponíveis. Sem esse valor, inclusive no catálogo inicial, estime `4 × carboidratos + 4 × proteínas + 9 × gorduras` em gramas por 100 g. A estimativa não considera outros componentes energéticos. Referência dos fatores gerais de Atwater na [FAO, tabela 4.1-1](https://www.fao.org/4/i3089e/i3089e.pdf#page=19).
- Para gasto informado, use diretamente as kcal ativas. Para estimar, aplique `(MET − 1) × peso em kg × minutos / 60`. O desconto de 1 MET é uma decisão do produto para excluir a parcela de repouso. Os METs são médias de referência para adultos e não medem o gasto individual. Consulte a [definição no Compêndio de Atividades Físicas](https://pacompendium.com/).
- A duração aceita vai de 1 a 1.440 minutos. No modo estimado, o peso é positivo e até 1.000 kg. O gasto ativo manual admite de 0 a 50.000 kcal. Limites de validação não indicam valores de saúde recomendados.
- O gasto ativo de cada registro é salvo com uma casa decimal. A soma do dia é multiplicada pelo percentual vigente e dividida por 100. O ajuste é arredondado para uma casa decimal e somado à base. A meta final também usa uma casa. Sem percentual ou com 0%, o ajuste é zero. Sem base, a meta final é nula. As quatro referências em gramas não mudam. O treino pertence à data local do início.
- As opções de intensidade são aproximações em torno de atividades do [Compêndio de 2024](https://pacompendium.com/). Os códigos abaixo identificam os valores escolhidos. Revisar estimativas e condições de uso antes de eventual comercialização.

| Atividade | Leve | Moderada | Intensa |
|---|---|---|---|
| [Caminhada](https://pacompendium.com/walking/) | 2,8 · 17152 | 3,8 · 17190 | 4,8 · 17200 |
| [Corrida](https://pacompendium.com/running/) | 6,5 · 12028 | 8,5 · 12030 | 11 · 12070 |
| [Ciclismo](https://pacompendium.com/bicycling/) | 4 · 01010 | 8 · 01030 | 10 · 01040 |
| [Bike indoor (spinning)](https://pacompendium.com/bicycling/) | 5 · 01216 | 6,8 · 01200 | 9 · 01270 |

Bike indoor, incluída a pedido de Lucas em 17/12/2026: Leve usa a bicicleta estacionária a 60 W (01216), Moderada a bicicleta estacionária em geral (01200) e Intensa a aula de spinning/RPM (01270), conferidos na página de ciclismo do Compêndio de 2024.
| [Musculação](https://pacompendium.com/conditioning-exercise/) | 3 · 02056 | 3,5 · 02054 | 6 · 02050 |

## Fichas de musculação

- A ficha tem nome de 1 a 60 caracteres e pelo menos um movimento. A versão atual aceita cada um dos 304 códigos uma vez por ficha. A ordem é livre. Por movimento, são aceitas de 1 a 20 séries, de 1 a 999 repetições e carga opcional de 0 a 2.000 kg. São limites de entrada do software. Os valores iniciais são editáveis e não representam prescrição.
- Cada conta tem até uma sessão ativa. Iniciar copia a ficha e guarda o instante UTC. Editar ou excluir a ficha não altera essa cópia. Cada marcação salva a lista de séries realizadas e a versão. O par exercício e número de série é único na sessão.
- Pode-se concluir com pelo menos uma série marcada. O tempo sugerido inclui pausas e pode ser corrigido. O dia é o do início local indicado no formulário. A carga e as repetições descrevem a execução. O cálculo de energia continua usando duração, intensidade e peso corporal ou as kcal ativas informadas pelo usuário.
- A sessão em aberto ou descartada não afeta metas. A conclusão grava um treino com o nome e as séries feitas, mesmo com duas tentativas simultâneas. A atividade avulsa é independente. A exclusão da conta também remove fichas e sessões.
- Os desenhos locais ajudam a reconhecer o movimento. Os links externos abrem o YouTube por escolha do usuário. Os vídeos podem mudar ou sair do ar e a técnica não foi revisada por profissional.

O [índice das ilustrações](EXERCICIOS.md) identifica os 304 pares de imagens e a licença CC0. Há vídeo direto em 273 exercícios e busca no YouTube nos outros 31. A tabela abaixo registra os 16 links diretos originais. Os 257 vídeos acrescentados em 18/12/2026 estão em [videos-verificados.txt](videos-verificados.txt), com título e canal. Cada um foi conferido pelo oEmbed do YouTube (existe e permite incorporação) e pelo título, mas nenhum foi revisado por profissional.

| Movimento e vídeo | Grupo | Equipamento |
|---|---|---|
| [Agachamento livre](https://www.youtube.com/watch?v=iD2M2PPTzto) | Pernas | Peso corporal |
| [Supino reto com halteres](https://www.youtube.com/watch?v=fbupGf-T4KM) | Peito | Halteres e banco |
| [Remada unilateral](https://www.youtube.com/watch?v=1jVhayykw_4) | Costas | Halter e banco |
| [Elevação lateral](https://www.youtube.com/watch?v=ewU_guoThdo) | Ombros | Halteres |
| [Rosca direta](https://www.youtube.com/watch?v=u4PIzfhxLts) | Bíceps | Halteres |
| [Tríceps na corda](https://www.youtube.com/watch?v=iVRwRt3CHwo) | Tríceps | Polia alta |
| [Ponte de glúteos](https://www.youtube.com/watch?v=Luvxb1b_Thw) | Glúteos | Peso corporal |
| [Abdominal bicicleta](https://www.youtube.com/watch?v=ZQdFeVgOlKg) | Abdômen | Peso corporal |
| [Puxada frontal](https://www.youtube.com/watch?v=yzlQK3s-a_Y) | Costas | Polia alta |
| [Flexão de braços](https://www.youtube.com/watch?v=lkvSelJ0tQ8) | Peito | Peso corporal |
| [Desenvolvimento sentado](https://www.youtube.com/watch?v=JWlDz1qaMr0) | Ombros | Halteres e banco |
| [Avanço](https://www.youtube.com/watch?v=1p6q08JWevE) | Pernas | Peso corporal |
| [Cadeira extensora](https://www.youtube.com/watch?v=YD_C9XJY5S8) | Pernas | Máquina |
| [Agachamento sumô](https://www.youtube.com/watch?v=zDoaba5FO1o) | Glúteos | Halter |
| [Elevação de panturrilhas](https://www.youtube.com/watch?v=cklp_Xh5V8M) | Pernas | Peso corporal |
| [Rosca martelo](https://www.youtube.com/watch?v=BZ8iJaL4hN0) | Bíceps | Halteres |

## Refeições, alimentos e IA

- Uma refeição tem de 1 a 40 itens, todos da base ou criados pelo próprio usuário. Cada quantidade deve ser positiva e de até 5.000 g. A data do registro precisa ser a partir de 2000 e não pode superar o horário do servidor em mais de dois dias.
- Os três macronutrientes têm valores de 0 a 100 g por 100 g de alimento e soma máxima de 100,5 g por tolerância de arredondamento. A porção de referência é positiva e tem até 2.000 g.
- Cada usuário pode cadastrar até 300 alimentos. O nome deve ser distinto dos seus alimentos e da base. Alimentos próprios não entram nas porções de exemplo. Um alimento utilizado em refeições não pode ser removido isoladamente.
- O código de barras precisa ter dígito verificador válido e 8, 12, 13 ou 14 algarismos. O sistema acrescenta um zero à esquerda aos códigos de 12 algarismos para consulta.
- O cadastro exige consentimento de tratamento de dados de saúde. A IA tem consentimento separado e revogável. Ao revogá-lo, a API exclui sugestões pendentes. O registro manual continua disponível.
- A cota soma as operações de IA bem-sucedidas do mesmo usuário no dia do servidor. O uso é reservado antes da chamada e devolvido se a IA falhar, então pedidos simultâneos não ultrapassam o limite. O plano gratuito permite cinco por padrão. Fotos de refeição e rótulo exigem Premium. A transcrição de plano não exige Premium e requer nova confirmação por envio.
- A IA preenche uma proposta revisável. A API preserva apenas uma sugestão de refeição pendente por pessoa. A confirmação de uma sugestão ocorre ao registrar a refeição. As metas importadas só são gravadas pelo envio do formulário.
- Desde 17/12/2026, na identificação da refeição, a IA usa o catálogo quando há correspondência. Para um alimento fora do catálogo, estima valores típicos por 100 g (carboidratos, proteínas, gorduras, fibras quando disponíveis e porção), na mesma chamada e sem gastar outro uso. A estimativa passa por `Regras.ValidarAlimento`; valores impossíveis não viram proposta, e um nome igual a um alimento existente usa o existente. O alimento estimado só é criado como alimento do usuário (origem IA) quando a refeição é gravada, e a pessoa pode conferir os valores ou escolher um da base antes. Uma nova descrição ou foto com a sugestão pendente acrescenta itens a ela; a sugestão continua única e guarda todos os itens. Antes, a IA não estimava nutrientes no registro da refeição.
- O consentimento específico para GroqCloud é separado de qualquer aceite anterior. O servidor pode enviar parte do catálogo ao identificar refeições. O plano alimentar admite até três imagens por envio. As assinaturas no aplicativo são simuladas e independem da cota da GroqCloud.

Consulte o [roteiro de testes](VALIDACAO.md) antes de alterar as regras.
