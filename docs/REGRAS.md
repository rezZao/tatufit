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

O [cálculo](../frontend/src/paginas/calculoMetas.ts) sugere valores iniciais editáveis. As combinações e limites são escolhas de implementação de 18/12/2026, sujeitas a revisão profissional. Nenhuma RN numerada foi alterada. A RN15 mantém o aviso de orientação. A aplicação do quiz volta à divisão igualitária da RN03.

As perguntas incluem objetivo, sexo, idade inteira de 18 a 100 anos (de 14 a 100 até 18/12/2026, quando Lucas restringiu o TatuFit a maiores de 18; as regras para menores citadas abaixo ficaram no código sem uso), altura de 120 a 230 cm, peso de 30 a 300 kg, rotina fora do treino, exercícios, estratégia, controle opcional de carboidratos, refeições e situações de cuidado. Só as duas opções de perda exibem a pergunta de ritmo e prazo. Os dados do perfil e as respostas de saúde ficam na memória do navegador. O envio do formulário grava as metas e, se escolhidos, os quilos a perder, o prazo e a data inicial.

### Energia e prazo

- Gasto em repouso pela equação de Mifflin-St Jeor (1990): `10 × peso + 6,25 × altura − 5 × idade`, com +5 para o sexo masculino e −161 para o feminino. O gasto diário multiplica esse valor por 1,2 (pouco ativo), 1,375 (levemente ativo), 1,55 (ativo) ou 1,725 (muito ativo). A rotina exclui os treinos, que continuam entrando pela porcentagem de ajuste.
- Manutenção e recomposição usam o gasto estimado. Ganho acrescenta 10%. Para perder peso ou preservar massa durante a perda, o ritmo gradual usa até 10% de redução e o moderado, até 20%. A interface começa em gradual. Sem prazo aplica-se o percentual escolhido. O resultado é arredondado à dezena de kcal.
- Com prazo, o corte diário inicial usa o menor valor entre o teto escolhido e `7.700 × quilos / dias`. Acima do teto, o quiz avisa e pode sugerir uma data a `arredondar para cima(7.700 × quilos / teto diário em kcal)` dias do início. A pessoa decide se aceita a troca. A simplificação de 7.700 kcal/kg não prevê a trajetória do peso, pois o gasto e a composição corporal variam. Consulte a [análise das limitações do modelo linear](https://pmc.ncbi.nlm.nih.gov/articles/PMC4035446/).
- O calendário aceita datas entre 7 e 728 dias após o início. O planejador rejeita mais de 0,9 kg ou 1% do peso inicial por semana, valendo o menor teto, além de peso final com IMC abaixo de 18,5. Esses limites conservadores do aplicativo usam como contexto as orientações sobre ritmo gradual do [CDC](https://www.cdc.gov/healthy-weight-growth/losing-weight/index.html), a [referência de IMC da OMS](https://www.who.int/data/gho/data/indicators/indicator-details/gho/prevalence-of-underweight-among-adults-bmi-18-%28crude-estimate%29-%28-%29) e a [revisão sobre redução de peso em atletas](https://pmc.ncbi.nlm.nih.gov/articles/pmid/42867412/).
- A diferença entre as datas é contada em dias corridos, sem arredondar para semanas. Planos antigos preservam sete dias por semana informada. Hoje mostra os dias restantes em relação à data consultada. Editar as refeições preserva o início. Reaplicar o quiz com um novo prazo inicia outra contagem. O fim do prazo pede revisão, sem alterar o consumo ou as metas automaticamente.

### Treino e distribuição

- A referência de proteína em g/kg começa em 1,2 para manter, 1,6 para perder, recompor ou ganhar e 1,8 para preservar massa no emagrecimento. O treino opcional aceita de 1 a 14 sessões semanais e de 1 a 480 minutos por sessão. O quiz considera regular a rotina com duas ou mais sessões, pelo menos 90 minutos semanais e intensidade moderada ou alta. Força ou treino misto regular acrescenta 0,2 g/kg. Força isolada ou outra modalidade regular estabelece piso de 1,4 g/kg.
- Mais proteínas acrescenta 0,2 g/kg. O fator máximo é 2,2 g/kg. A estimativa respeita o limite de 35% da base e 500 g. Quando a primeira conta excede 40% da energia, a estratégia fica bloqueada e o quiz informa os gramas, o percentual e as calorias. As regras de treino são heurísticas do produto. A [literatura sobre proteína em atletas em déficit](https://pubmed.ncbi.nlm.nih.gov/29182451/) não valida a fórmula individual.
- A estratégia equilibrada comum parte de 45% de carboidratos e usa o saldo após proteína para gorduras, até 30% da base. Na preservação de massa ou na opção com mais proteína, a gordura parte de 0,8 g/kg entre 20 e 30% da base. A opção com menos carboidratos usa 35% de gordura. O restante vai para carboidratos.
- A estratégia personalizada abre o editor, também disponível nas demais. Alterar proteínas ou gorduras ajusta carboidratos. Alterar carboidratos ajusta gorduras. A conta usa 4/4/9 kcal por grama, com uma casa decimal para edição e valores inteiros na sugestão. Desligar o controle de carboidratos deixa o limite vazio, mantendo sua parcela na conta.
- Fibras em gramas por dia seguem a estimativa `max(25, arredondar(kcal base × 14 / 1.000))`. O aplicativo usa a densidade das [DRIs do Canadá](https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/dietary-reference-intakes/tables/reference-values-macronutrients.html) e o mínimo de fibras naturalmente presentes nos alimentos indicado pela [OMS](https://www.who.int/news/item/17-07-2023-who-updates-guidelines-on-fats-and-carbohydrates). O cadastro registra fibras totais e não distingue a origem.
- O editor usa de 10 a 35% para proteínas, com máximo de 2,4 g/kg, de 20 a 35% para gorduras (mínimo de 25% para menores de 18 anos) e de 30 a 65% para carboidratos. Há tolerância de meio grama por arredondamento. Abaixo de 45% de carboidratos surge um aviso porque essa estratégia fica abaixo da referência geral citada acima. Esses intervalos técnicos não são prescrições.
- O quiz mantém as refeições do formulário ou propõe de três a seis horários editáveis. Ele não aplica uma sugestão de perda para menores de 18 anos, pessoas com IMC abaixo de 18,5 ou com gestação, amamentação, condição de saúde em acompanhamento ou histórico de transtorno alimentar assinalados. Metas abaixo de 1.200 kcal, distribuições incompatíveis e prazos sem redução após arredondamento também bloqueiam a sugestão. A entrada manual continua disponível com orientação profissional.

### Conferência das respostas

Comportamento incluído pelo Codex em 18/12/2026 (commits `40affa8` e `f889e06`). Os limites numéricos acima não mudaram e nenhuma RN numerada foi alterada. As mudanças antecipam a conferência e explicam cada bloqueio.

- O quiz calcula as quatro estratégias com as mesmas respostas e os mesmos limites do resultado e do editor (`conferirEstrategias`). Trocar de estratégia não altera o ritmo, a quantidade nem a data.
- Na pergunta de ritmo e prazo, a quantidade é conferida antes da data: de 0,1 a 100 kg, com até uma casa decimal, e peso final com IMC a partir de 18,5. Com os dois campos válidos, a pergunta mostra o peso desejado, os dias, o ritmo semanal e se o prazo cabe no ritmo escolhido. Se o prazo pedir um corte maior, ela informa o percentual mantido e oferece a data sugerida em um botão. A data só muda se a pessoa usar o botão.
- Se a opção Mais proteínas não couber e a Equilibrada couber, a mesma pergunta explica o motivo e informa a proteína prevista na Equilibrada, que mantém a data.
- Na pergunta de distribuição, cada opção mostra a proteína, a gordura e, com o controle ligado, os carboidratos previstos, ou o motivo de não caber. A Personalizada mostra a proteína inicial. Uma estratégia bloqueada não avança enquanto houver outra compatível. O botão "Usar (opção) e manter a data" faz a troca. Se nenhuma couber, o motivo aparece e o resultado explica o bloqueio.
- Cada bloqueio tem mensagem própria: perfil que exige profissional para perder peso, meta abaixo de 1.200 kcal, meta arredondada que não fica abaixo do gasto estimado com o prazo pedido, proteína inicial acima de 40% das calorias, gordura fora dos limites, carboidratos fora de 30 a 65% ou acima de 1.000 g e proteína final acima de 35%.
- O resultado bloqueado tem o título "Por que o quiz não gerou uma sugestão?" e mostra o motivo e os avisos de cuidado. Os avisos de prazo limitado e de proteína limitada só aparecem quando há sugestão. Sem bloqueio, o resultado oferece "Trocar estratégia". Para adultos sem situação de cuidado assinalada que escolheram perder peso, oferece também "Rever ritmo e prazo".
- O editor aponta qual nutriente saiu da faixa. Se a data deixar de valer depois da pergunta de prazo, o quiz mostra o motivo e o botão "Rever a data".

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
- Os desenhos locais ajudam a reconhecer o movimento. No catálogo, na ficha, nas ilustrações e durante a sessão, **Ver vídeo** abre o player sobre a tela atual. O YouTube só é carregado ao tocar no botão. Fechar remove o player e preserva os campos e séries da ficha. O link **Abrir no YouTube** permite usar outra aba se a incorporação falhar. Para exercícios sem vídeo específico, **Buscar vídeo** abre a pesquisa externa. Os vídeos podem mudar ou sair do ar e a técnica não foi revisada por profissional.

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

- Câmera e galeria seguem as mesmas regras de acesso e confirmação. No chat, fotografar anexa a imagem à mensagem em edição. Só enviar a mensagem inicia a análise. Cada alimento continua separado na revisão. Nenhuma RN numerada mudou.

- Uma refeição tem de 1 a 40 itens, todos da base ou criados pelo próprio usuário. Cada quantidade deve ser positiva e de até 5.000 g. A data do registro precisa ser a partir de 2000 e não pode superar o horário do servidor em mais de dois dias.
- Os três macronutrientes têm valores de 0 a 100 g por 100 g de alimento e soma máxima de 100,5 g por tolerância de arredondamento. A porção de referência é positiva e tem até 2.000 g.
- Cada usuário pode cadastrar até 300 alimentos. O nome deve ser distinto dos seus alimentos e da base. Alimentos próprios não entram nas porções de exemplo. Um alimento utilizado em refeições não pode ser removido isoladamente.
- O código de barras precisa ter dígito verificador válido e 8, 12, 13 ou 14 algarismos. O sistema acrescenta um zero à esquerda aos códigos de 12 algarismos para consulta.
- O cadastro exige consentimento de tratamento de dados de saúde. A IA tem consentimento separado e revogável. Ao revogá-lo, a API exclui sugestões pendentes. O registro manual continua disponível.
- A cota soma as operações de IA bem-sucedidas do mesmo usuário no dia do servidor. O uso é reservado antes da chamada e devolvido se a IA falhar, então pedidos simultâneos não ultrapassam o limite. O plano gratuito permite cinco por padrão. Fotos de refeição e rótulo exigem Premium. A transcrição de plano não exige Premium e requer nova confirmação por envio.
- A IA preenche uma proposta revisável. A API preserva apenas uma sugestão de refeição pendente por pessoa. A confirmação de uma sugestão ocorre ao registrar a refeição, e a sugestão confirmada continua no banco (ver "Prazo de guarda"). As metas importadas só são gravadas pelo envio do formulário.
- Desde 17/12/2026, na identificação da refeição, a IA usa o catálogo quando há correspondência. Para um alimento fora do catálogo, estima valores típicos por 100 g (carboidratos, proteínas, gorduras, fibras quando disponíveis e porção), na mesma chamada e sem gastar outro uso. A estimativa passa por `Regras.ValidarAlimento`; valores impossíveis não viram proposta, e um nome igual a um alimento existente usa o existente. O alimento estimado só é criado como alimento do usuário (origem IA) quando a refeição é gravada, e a pessoa pode conferir os valores ou escolher um da base antes. O botão **Conferir valores** também permite salvar explicitamente o alimento antes de gravar a refeição.
- Desde 19/12/2026, por pedido de Lucas, texto e foto compartilham um chat. A IA recebe a mensagem atual e os nomes e pesos do rascunho. Uma resposta pode substituir, alterar o peso, remover ou acrescentar itens. Um item não citado nas operações mantém seus dados. O texto de correção usa a cota como as demais análises. Só envios com imagem exigem Premium nesse fluxo. Uma foto inicial sem legenda ainda permite a consulta por código de barras antes de acionar a IA.
- **Adicionar à refeição** transfere os itens em revisão para a lista editável, cada um com sua quantidade. Até esse passo os itens não entram nos totais. O registro final continua exigindo confirmação. Outra rodada de chat trata apenas de novos itens, preservando os já adicionados. Descartar o rascunho não remove itens anteriores. O banco de alimentos tem aba própria e não depende da IA.
- **Criar alimento** também admite chat. As respostas usam a última estimativa do alimento por 100 g e a porção de referência. **Revisar antes de salvar** preenche o formulário e **Salvar alimento** efetiva o cadastro. O cadastro manual e por código de barras continua disponível.
- O consentimento específico para GroqCloud é separado de qualquer aceite anterior. O servidor pode enviar parte do catálogo ao identificar refeições. O plano alimentar admite até três imagens por envio. As assinaturas no aplicativo são simuladas e independem da cota da GroqCloud.

## Conta, sessão e privacidade

Decisões de Lucas de 18/12/2026, implementadas pelo Claude Code (commits `6f0166f`, `e18a274` e `d16daf1`). Nenhuma RN numerada foi alterada. Detalhes legais em [LGPD.md](LGPD.md).

- O TatuFit é só para maiores de 18 anos. O cadastro exige a declaração "Tenho 18 anos ou mais" e a versão atual dos termos (`Termos.Versao`, hoje 2). O cadastro guarda apenas a data da declaração. O quiz aceita idades de 18 a 100 anos.
- Contas com `VersaoTermos` 0 ou 1 ou sem declaração de maioridade veem a tela "Atualizamos a política de privacidade" ao entrar. Para continuar, declaram a maioridade e aceitam os termos atualizados. A política e a tela Conta permanecem acessíveis para ler, baixar os dados ou excluir a conta. A trava é só na interface. A API continua respondendo a essas contas. Aceitar os termos não inicia uma conexão com o YouTube.
- Senhas novas, no cadastro e na troca, têm de 12 a 128 caracteres. Antes eram 8. As senhas antigas continuam entrando até serem trocadas.
- Nome, e-mail e senha são alterados na tela Conta. E-mail e senha exigem a senha atual. A senha errada conta para o bloqueio de 8 tentativas por e-mail. A troca de senha encerra o login dos outros aparelhos e mantém o atual.
- "Sair" encerra o login em todos os aparelhos. Cada conta tem uma versão de sessão gravada no cookie. Sair ou trocar a senha aumenta a versão, e cookies com a versão anterior recebem 401. A versão fica em memória por até 2 minutos em cada servidor. No servidor que atendeu o pedido, a mudança vale na hora. Cookies anteriores a esta mudança valem como versão 0.
- "Baixar meus dados" gera um JSON com tudo o que a conta guarda, exceto a senha e a versão da sessão.
- A política de privacidade fica em `/privacidade`, aberta a todos. Mudança de finalidade, operador, transferência ou direitos exige subir a versão dos termos nos dois lugares (`Termos.Versao` e `versaoTermos` em `api.ts`).
- **Prazo de guarda**: tudo fica no banco até a exclusão da conta. Lucas decidiu que os registros de IA, as sugestões confirmadas e os contadores de uso, continuam no banco ("não quero que os registros de IA sejam apagados, tem que continuar no banco"). A opção A, que os apagava (`2b7729a`), foi desfeita em `d16daf1`. A sugestão pendente continua sumindo ao descartar, ao pedir outra ou ao revogar a IA, como antes, e Lucas confirmou que fica assim ("Deixar como está"). Contas sem uso não são apagadas.

Consulte o [roteiro de testes](VALIDACAO.md) antes de alterar as regras.
