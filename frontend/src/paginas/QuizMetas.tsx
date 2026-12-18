import { useRef, useState, type ReactNode } from 'react'
import { Aviso } from '../componentes/Base'
import type { MetaPerda } from '../api'
import { AjusteMacros } from './AjusteMacros'
import { dataDaMeta, ritmoSemanal } from './MetaPeso'
import { dataIso, fmt, lerNumero, somarDias } from '../util'
import {
  conferirEstrategias,
  erroQuilos,
  erroPrazo,
  diasEntre,
  prazoMinimo,
  prazoMaximo,
  perderPeso,
  treinoValido,
  erroDistribuicao,
  type Distribuicao,
  type Deficit,
  type Estrategia,
  type RotinaTreino,
  limitesQuiz,
  refeicoesParaQuantidade,
  respostasValidas,
  type Atividade,
  type Cuidado,
  type Objetivo,
  type RefeicaoSugerida,
  type Sexo,
} from './calculoMetas'

export interface MetasDoQuiz {
  metaPerda: MetaPerda | null
  metaCalorias: number
  metaProteina: number
  metaGordura: number | null
  metaFibra: number
  limiteCarbo: number | null
  // null mantém as refeições que já estão no formulário.
  refeicoes: RefeicaoSugerida[] | null
}

interface Opcao<T extends string> {
  valor: T
  rotulo: string
  detalhe?: string
}

const objetivos: Opcao<Objetivo>[] = [
  { valor: 'perder', rotulo: 'Perder peso', detalhe: 'Escolha um ritmo e, se quiser, um prazo.' },
  { valor: 'preservar', rotulo: 'Perder gordura e preservar massa muscular', detalhe: 'Déficit com prioridade para proteínas.' },
  { valor: 'recompor', rotulo: 'Recomposição corporal', detalhe: 'Calorias de manutenção com mais proteína e foco em treino de força.' },
  { valor: 'manter', rotulo: 'Manter o peso', detalhe: 'A meta acompanha o gasto estimado.' },
  { valor: 'ganhar', rotulo: 'Ganhar peso ou massa', detalhe: 'A meta fica 10% acima do gasto estimado.' },
]

const sexos: Opcao<Sexo>[] = [
  { valor: 'feminino', rotulo: 'Feminino' },
  { valor: 'masculino', rotulo: 'Masculino' },
]

const atividades: Opcao<Atividade>[] = [
  { valor: 'pouco', rotulo: 'Pouco ativo', detalhe: 'Passo a maior parte do dia sentado.' },
  { valor: 'leve', rotulo: 'Levemente ativo', detalhe: 'Caminho um pouco e faço tarefas leves.' },
  { valor: 'ativo', rotulo: 'Ativo', detalhe: 'Fico em pé ou caminhando boa parte do dia.' },
  { valor: 'muito', rotulo: 'Muito ativo', detalhe: 'Tenho trabalho físico pesado.' },
]

const estrategias: Opcao<Estrategia>[] = [
  { valor: 'equilibrada', rotulo: 'Equilibrada', detalhe: 'Distribuição sugerida para seu objetivo e seus treinos.' },
  { valor: 'proteica', rotulo: 'Mais proteínas', detalhe: 'Aumenta a parcela de proteína dentro dos limites do quiz.' },
  { valor: 'reduzida', rotulo: 'Menos carboidratos', detalhe: 'Reserva 35% da energia para gorduras e mantém a proteína do objetivo.' },
  { valor: 'personalizada', rotulo: 'Personalizada', detalhe: 'Ajuste gramas ou porcentagens no resultado.' },
]

const modalidades: Opcao<RotinaTreino['modalidade'] | 'nenhum'>[] = [
  { valor: 'forca', rotulo: 'Musculação ou força' },
  { valor: 'cardio', rotulo: 'Cardio' },
  { valor: 'misto', rotulo: 'Força e cardio' },
  { valor: 'outro', rotulo: 'Outra modalidade' },
  { valor: 'nenhum', rotulo: 'Não treino no momento' },
]

const cuidados: Opcao<Cuidado>[] = [
  { valor: 'gestacao', rotulo: 'Estou gestante ou amamentando' },
  { valor: 'condicao', rotulo: 'Tenho uma condição de saúde em acompanhamento', detalhe: 'Por exemplo, diabetes, doença renal ou cardíaca.' },
  { valor: 'transtorno', rotulo: 'Tenho ou já tive transtorno alimentar' },
]



function Escolha<T extends string>({ nome, opcoes, valor, aoEscolher }: {
  nome: string
  opcoes: Opcao<T>[]
  valor: T | ''
  aoEscolher: (valor: T) => void
}) {
  return (
    <div className="quiz-opcoes">
      {opcoes.map((o) => (
        <label key={o.valor} className="quiz-opcao">
          <input type="radio" name={nome} checked={valor === o.valor} onChange={() => aoEscolher(o.valor)} />
          <span>
            {o.rotulo}
            {o.detalhe && <small>{o.detalhe}</small>}
          </span>
        </label>
      ))}
    </div>
  )
}

function Medida({ rotulo, valor, aoMudar, minimo, maximo, inteiro = false }: {
  rotulo: string
  valor: string
  aoMudar: (valor: string) => void
  minimo: number
  maximo: number
  inteiro?: boolean
}) {
  const numero = lerNumero(valor)
  const invalido = valor.trim() !== '' && (numero === null || numero < minimo || numero > maximo || (inteiro && !Number.isInteger(numero)))
  return (
    <label className="campo campo-curto">
      <span>{rotulo}</span>
      <input inputMode={inteiro ? 'numeric' : 'decimal'} value={valor} aria-invalid={invalido} onChange={(e) => aoMudar(e.target.value)} />
      <small className={invalido ? 'erro-meta' : undefined}>De {fmt(minimo)} a {fmt(maximo)}{inteiro && invalido && ' em números inteiros'}</small>
    </label>
  )
}

export function QuizMetas({ refeicoesAtuais, aoAplicar }: {
  refeicoesAtuais: number
  aoAplicar: (metas: MetasDoQuiz) => void
}) {
  const painel = useRef<HTMLDetailsElement>(null)
  const [passo, setPasso] = useState(0)
  const [objetivo, setObjetivo] = useState<Objetivo | ''>('')
  const [sexo, setSexo] = useState<Sexo | ''>('')
  const [idade, setIdade] = useState('')
  const [altura, setAltura] = useState('')
  const [peso, setPeso] = useState('')
  const [atividade, setAtividade] = useState<Atividade | ''>('')
  const [modalidade, setModalidade] = useState<RotinaTreino['modalidade'] | 'nenhum' | ''>('')
  const [sessoes, setSessoes] = useState('')
  const [minutos, setMinutos] = useState('')
  const [intensidade, setIntensidade] = useState<RotinaTreino['intensidade']>('moderada')
  const [deficit, setDeficit] = useState<Deficit>('gradual')
  const [comPrazo, setComPrazo] = useState(false)
  const [quilos, setQuilos] = useState('')
  const [fim, setFim] = useState('')
  const [estrategia, setEstrategia] = useState<Estrategia>('equilibrada')
  const [carbo, setCarbo] = useState(true)
  const [editado, setEditado] = useState<Distribuicao | null | undefined>()
  const [refeicoes, setRefeicoes] = useState<string>('manter')
  const [marcados, setMarcados] = useState<Cuidado[]>([])
  const [aplicado, setAplicado] = useState(false)

  const medidas = { idade: lerNumero(idade) ?? NaN, alturaCm: lerNumero(altura) ?? NaN, pesoKg: lerNumero(peso) ?? NaN }
  const perda = !!objetivo && perderPeso(objetivo)
  const treino: RotinaTreino | undefined = modalidade && modalidade !== 'nenhum'
    ? { modalidade, sessoes: lerNumero(sessoes) ?? NaN, minutos: lerNumero(minutos) ?? NaN, intensidade }
    : undefined
  const inicio = dataIso()
  const prazo = perda && comPrazo ? { quilos: lerNumero(quilos) ?? NaN, dias: diasEntre(inicio, fim) } : undefined
  const erro = prazo ? erroPrazo(prazo, medidas.pesoKg, medidas.alturaCm) : null
  const metaPerda = prazo && !erro ? { quilos: prazo.quilos, inicio, fim } : null
  const passoPrazo = 5
  const passoEstrategia = perda ? passoPrazo + 1 : passoPrazo
  const erroQuantidade = prazo && quilos.trim() ? erroQuilos(prazo.quilos, medidas.pesoKg, medidas.alturaCm) : null
  const conferir = passo >= passoEstrategia || (passo === passoPrazo && !!prazo)
  const opcoes = conferir && objetivo && sexo && atividade && !erro
    ? conferirEstrategias({ objetivo, sexo, atividade, controlarCarbo: carbo, cuidados: marcados, treino, deficit, prazo, ...medidas })
    : null
  const atual = opcoes?.[estrategia]
  const alternativa = opcoes && estrategias.find(o => !opcoes[o.valor].erro)
  const previa = atual?.resultado ?? null
  const dataSugerida = previa?.diasSugeridos && previa.diasSugeridos <= prazoMaximo
    ? somarDias(inicio, previa.diasSugeridos) : null
  const trocar = !!(atual?.resultado.bloqueio && alternativa)
  const respondido = [
    objetivo !== '', sexo !== '', respostasValidas(medidas), atividade !== '',
    modalidade === 'nenhum' || (!!treino && treinoValido(treino)),
    ...(perda ? [!erro] : []),
    !trocar, refeicoes !== '', true,
  ]

  function ir(novo: number) {
    setAplicado(false)
    setEditado(undefined)
    setPasso(novo)
    requestAnimationFrame(() => {
      const titulo = painel.current?.querySelector<HTMLElement>('legend, h3')
      titulo?.focus({ preventScroll: true })
      if (painel.current && painel.current.getBoundingClientRect().top < 0)
        painel.current.scrollIntoView({ block: 'start' })
    })
  }

  const opcoesEstrategia = estrategias.map(o => {
    if (!opcoes || !alternativa) return o
    const { resultado, erro } = opcoes[o.valor]
    if (erro) return { ...o, detalhe: erro }
    if (resultado.metaGordura == null || resultado.carboCalculado == null) return o
    const gramas = fmt(resultado.metaProteina) + ' g de proteína'
    return { ...o, detalhe: gramas + (o.valor === 'personalizada' ? ' para começar. Ajuste no resultado.'
      : ' · ' + fmt(resultado.metaGordura) + ' g de gordura' + (carbo ? ' · ' + fmt(resultado.carboCalculado) + ' g de carboidratos' : '')) }
  })

  const perguntas: [string, ReactNode][] = [
    ['Qual é o seu objetivo?', <Escolha nome="quiz-objetivo" opcoes={objetivos} valor={objetivo} aoEscolher={setObjetivo} />],
    [
      'Qual é o seu sexo biológico?',
      <>
        <p className="texto-apoio">A fórmula do gasto de energia usa essa informação. Ela não fica guardada.</p>
        <Escolha nome="quiz-sexo" opcoes={sexos} valor={sexo} aoEscolher={setSexo} />
      </>,
    ],
    [
      'Quais são as suas medidas?',
      <>
        <p className="texto-apoio">Idade, altura e peso ficam apenas neste cálculo. Informe a altura em centímetros.</p>
        <div className="formulario-linha">
          <Medida inteiro rotulo="Idade (anos)" valor={idade} aoMudar={setIdade} {...limitesQuiz.idade} />
          <Medida rotulo="Altura (cm)" valor={altura} aoMudar={setAltura} {...limitesQuiz.alturaCm} />
          <Medida rotulo="Peso (kg)" valor={peso} aoMudar={setPeso} {...limitesQuiz.pesoKg} />
        </div>
      </>,
    ],
    [
      'Como é a sua rotina, sem contar os treinos?',
      <>
        <p className="texto-apoio">Os treinos que você registra entram na meta pelo ajuste de treino, mais abaixo.</p>
        <Escolha nome="quiz-atividade" opcoes={atividades} valor={atividade} aoEscolher={setAtividade} />
      </>,
    ],
    [
      'Como você costuma treinar?',
      <>
        <Escolha nome="quiz-modalidade" opcoes={modalidades} valor={modalidade} aoEscolher={setModalidade} />
        {treino && <>
          <div className="formulario-linha rotina-quiz">
            <Medida inteiro rotulo="Treinos por semana" valor={sessoes} aoMudar={setSessoes} minimo={1} maximo={14} />
            <Medida inteiro rotulo="Minutos por treino" valor={minutos} aoMudar={setMinutos} minimo={1} maximo={480} />
            <label className="campo"><span>Intensidade habitual</span>
              <select value={intensidade} onChange={e => setIntensidade(e.target.value as RotinaTreino['intensidade'])}>
                <option value="leve">Leve</option><option value="moderada">Moderada</option><option value="alta">Alta</option>
              </select>
            </label>
          </div>
          <p className="texto-apoio">Use números inteiros. O treino planejado orienta a proteína. Só os treinos registrados podem acrescentar calorias.</p>
        </>}
      </>,
    ],
    ...(perda ? [[
      'Qual ritmo você prefere?',
      <>
        <Escolha nome="quiz-deficit" opcoes={[
          { valor: 'gradual', rotulo: 'Gradual', detalhe: 'Reduz até 10% do gasto diário estimado.' },
          { valor: 'moderado', rotulo: 'Moderado', detalhe: 'Reduz até 20% do gasto diário estimado.' },
        ]} valor={deficit} aoEscolher={setDeficit} />
        <label className="marcar prazo-opcao">
          <input type="checkbox" checked={comPrazo} onChange={e => setComPrazo(e.target.checked)} />
          Definir meta de peso
        </label>
        {prazo && <>
          <div className="formulario-linha">
            <label className="campo">
              <span>Quilos a perder</span>
              <input inputMode="decimal" required aria-invalid={!!erroQuantidade} placeholder="Ex. 3,5" value={quilos} onChange={e => setQuilos(e.target.value)} />
            </label>
            <label className="campo">
              <span>Data da meta</span>
              <input type="date" required aria-invalid={!!(fim && erro && !erroQuantidade && quilos.trim())} min={somarDias(inicio, prazoMinimo)} max={somarDias(inicio, prazoMaximo)}
                value={fim} onChange={e => setFim(e.target.value)} />
            </label>
          </div>
          <div role="status" aria-atomic="true">
            {erroQuantidade || (quilos.trim() && fim && erro) ? (
              <p className="erro-meta">{erroQuantidade || erro}</p>
            ) : !metaPerda ? (
              <p className="texto-apoio">{!quilos.trim() ? 'Informe quantos quilos quer perder.' :
                'Escolha uma data para conferir o ritmo e as opções de nutrientes.'}</p>
            ) : opcoes && previa && (
              <div className="resumo-prazo">
                <strong>De {fmt(medidas.pesoKg)} kg para {fmt(medidas.pesoKg - prazo.quilos)} kg</strong>
                <span>{prazo.dias} dias · {ritmoSemanal(prazo.quilos, prazo.dias)}</span>
                <div className="conferencia-prazo">
                  {!alternativa ? <p>{atual?.erro}</p> : <>
                    {previa.prazoLimitado ? <>
                      <strong>O prazo pede um corte maior que o ritmo escolhido.</strong>
                      <p>O quiz limita a redução a {fmt(-previa.ajuste * 100)}%. Você pode manter a data como referência ou ampliar o prazo.</p>
                      {dataSugerida && <button type="button" className="botao-texto" onClick={() => setFim(dataSugerida)}>
                        Usar {dataDaMeta(dataSugerida)}
                      </button>}
                    </> : <strong>O prazo cabe no ritmo escolhido.</strong>}
                    {opcoes.proteica.erro && !opcoes.equilibrada.erro ?
                      <p><b>Mais proteínas</b> · {opcoes.proteica.erro} A opção “Equilibrada” mantém a data e prevê {fmt(opcoes.equilibrada.resultado.metaProteina)} g de proteína por dia.</p>
                      : <p>Base estimada de {fmt(previa.metaCalorias)} kcal por dia. Compare as opções de nutrientes na próxima pergunta.</p>}
                  </>}
                </div>
              </div>
            )}
          </div>
        </>}
      </>,
    ] as [string, ReactNode]] : []),
    [
      'Como quer distribuir os nutrientes?',
      <>
        {previa && alternativa && <p className="texto-apoio">Base de {fmt(previa.metaCalorias)} kcal por dia{metaPerda && ' · Meta para ' + dataDaMeta(metaPerda.fim)}</p>}
        <Escolha nome="quiz-estrategia" opcoes={opcoesEstrategia} valor={estrategia} aoEscolher={setEstrategia} />
        <div role="status">
          {trocar && alternativa && <div className="conferencia-estrategia">
            <strong>Escolha outra opção para continuar.</strong>
            <button type="button" className="botao-texto" onClick={() => setEstrategia(alternativa.valor)}>
              Usar {alternativa.rotulo}{metaPerda && ' e manter a data'}
            </button>
          </div>}
          {!alternativa && atual?.erro && <p className="erro-meta">{atual.erro}</p>}
        </div>
        <label className="marcar prazo-opcao">
          <input type="checkbox" checked={carbo} onChange={e => setCarbo(e.target.checked)} />
          Acompanhar o limite diário de carboidratos
        </label>
      </>,
    ],
    [
      'Quantas refeições você faz por dia?',
      <Escolha
        nome="quiz-refeicoes"
        valor={refeicoes}
        aoEscolher={setRefeicoes}
        opcoes={[
          { valor: 'manter', rotulo: `Manter as ${refeicoesAtuais} refeições do formulário` },
          ...['3', '4', '5', '6'].map((n) => ({ valor: n, rotulo: `${n} refeições` })),
        ]}
      />,
    ],
    [
      'Alguma destas situações vale para você?',
      <>
        <p className="texto-apoio">Opcional. As respostas ficam no navegador. Algumas situações exigem acompanhamento antes de definir uma meta de perda.</p>
        <div className="quiz-opcoes">
          {cuidados.map((c) => (
            <label key={c.valor} className="quiz-opcao">
              <input
                type="checkbox"
                checked={marcados.includes(c.valor)}
                onChange={(e) => setMarcados((l) => (e.target.checked ? [...l, c.valor] : l.filter((x) => x !== c.valor)))}
              />
              <span>
                {c.rotulo}
                {c.detalhe && <small>{c.detalhe}</small>}
              </span>
            </label>
          ))}
        </div>
      </>,
    ],
  ]

  const total = perguntas.length
  const resultado = passo === total ? previa : null
  const macros = editado ?? (resultado && resultado.metaGordura != null && resultado.carboCalculado != null
    ? { proteina: resultado.metaProteina, gordura: resultado.metaGordura, carbo: resultado.carboCalculado } : null)
  const foraDaFaixa = macros && resultado && erroDistribuicao(macros, resultado.metaCalorias, medidas.pesoKg, medidas.idade)

  function aplicar() {
    if (!resultado || !macros || resultado.bloqueio || foraDaFaixa || editado === null) return
    aoAplicar({
      metaCalorias: resultado.metaCalorias,
      metaProteina: macros.proteina,
      metaGordura: macros.gordura,
      metaFibra: resultado.metaFibra,
      limiteCarbo: carbo ? macros.carbo : null,
      metaPerda,
      refeicoes: refeicoes === 'manter' ? null : refeicoesParaQuantidade(Number(refeicoes)),
    })
    setAplicado(true)
  }

  return (
    <details ref={painel} className="cartao importar-plano quiz-metas">
      <summary>Montar metas com um quiz</summary>
      {erro && passo > passoPrazo ? (
        <Aviso tipo="alerta">{erro} <button type="button" className="botao-texto" onClick={() => ir(passoPrazo)}>Rever a data</button></Aviso>
      ) : resultado === null ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (respondido[passo]) ir(passo + 1)
          }}
        >
          <progress className="progresso-quiz" aria-label="Progresso do quiz" value={passo + 1} max={total} />
          <fieldset className="quiz-pergunta">
            <legend tabIndex={-1}>
              <small>Pergunta {passo + 1} de {total}</small>
              {perguntas[passo][0]}
            </legend>
            {perguntas[passo][1]}
          </fieldset>
          <div className="acoes">
            {passo > 0 && (
              <button type="button" className="botao botao-secundario botao-pequeno" onClick={() => ir(passo - 1)}>
                Voltar
              </button>
            )}
            <button className="botao botao-pequeno" disabled={!respondido[passo]}>
              {passo === total - 1 ? 'Ver resultado' : 'Próxima'}
            </button>
          </div>
        </form>
      ) : (
        <div className="quiz-resultado">
          <h3 tabIndex={-1}>Sugestão de metas</h3>
          {resultado.bloqueio ? (
            <Aviso tipo="alerta" titulo="Por que o quiz não gerou uma sugestão?">
              <p>{resultado.bloqueio}</p>
              {resultado.avisos.map(a => <p key={a}>{a}</p>)}
            </Aviso>
          ) : macros && <>
            {metaPerda && <div className="resumo-prazo">
              <strong>Perder {fmt(metaPerda.quilos)} kg até {dataDaMeta(metaPerda.fim)}</strong>
              <span>Peso desejado de {fmt(medidas.pesoKg - metaPerda.quilos)} kg · {ritmoSemanal(metaPerda.quilos, diasEntre(metaPerda.inicio, metaPerda.fim))}</span>
            </div>}
            <dl className="quiz-numeros" aria-live="polite">
              <div><dt>Meta base</dt><dd>{fmt(resultado.metaCalorias)} kcal</dd></div>
              <div><dt>Proteínas</dt><dd>{fmt(macros.proteina)} g</dd></div>
              <div><dt>Gorduras</dt><dd>{fmt(macros.gordura)} g</dd></div>
              <div><dt>Carboidratos</dt><dd>{carbo ? fmt(macros.carbo) + ' g' : 'sem limite'}</dd></div>
              <div><dt>Fibras</dt><dd>{fmt(resultado.metaFibra)} g</dd></div>
            </dl>
            <div className="faixa-macros" aria-hidden="true">
              <span style={{ flex: macros.proteina * 4 }} /><span style={{ flex: macros.gordura * 9 }} /><span style={{ flex: macros.carbo * 4 }} />
            </div>
            <p className="texto-apoio">
              Proteínas {fmt(macros.proteina * 400 / resultado.metaCalorias)}% · Gorduras {fmt(macros.gordura * 900 / resultado.metaCalorias)}% · Carboidratos {fmt(macros.carbo * 400 / resultado.metaCalorias)}%
            </p>
            {macros.carbo * 4 < resultado.metaCalorias * 0.45 - 2 &&
              <p className="texto-apoio">Carboidratos abaixo de 45% da energia. Confirme se a distribuição atende à sua rotina de treino com um nutricionista.</p>}
            <AjusteMacros kcal={resultado.metaCalorias} macros={macros} personalizado={estrategia === 'personalizada'}
              aoAlterar={setEditado} aoRestaurar={() => setEditado(undefined)} aplicado={aplicado} />
            {foraDaFaixa && <Aviso tipo="alerta">{foraDaFaixa} Ajuste o valor ou restaure a sugestão.</Aviso>}
            <details className="contas-quiz">
              <summary>Como chegamos a essas metas?</summary>
              <ul>
                <li>Seu gasto em repouso foi estimado em {fmt(resultado.basal)} kcal pela fórmula de Mifflin-St Jeor. Com a rotina, fica em {fmt(resultado.gasto)} kcal, sem treinos.</li>
                <li>{resultado.ajuste === 0 ? 'Mantivemos o gasto estimado' :
                  (resultado.ajuste < 0 ? 'Reduzimos ' : 'Acrescentamos ') + fmt(Math.abs(resultado.ajuste) * 100) + '%'} e arredondamos para dezenas de kcal.</li>
                {metaPerda && <li>Usamos 7.700 kcal por kg como aproximação para o corte inicial, respeitando o ritmo escolhido. Seu gasto varia e a perda real pode levar mais ou menos tempo.</li>}
                <li>O cálculo parte de {fmt(resultado.proteinaKg)} g de proteína por kg conforme o objetivo, a estratégia e a rotina de treino.
                  {treino && ' Você informou ' + treino.sessoes + (treino.sessoes === 1 ? ' treino e ' : ' treinos e ') + (treino.sessoes * treino.minutos) + ' minutos por semana.'}</li>
                <li>Proteínas e carboidratos contam 4 kcal/g e gorduras, 9 kcal/g.
                  {editado ? ' A distribuição foi ajustada por você.' : estrategia === 'reduzida'
                    ? ' Reservamos 35% para gorduras e destinamos o restante aos carboidratos depois da proteína.'
                    : estrategia === 'proteica' || objetivo === 'preservar'
                      ? ' Partimos de 0,8 g/kg de gorduras, entre 20 e 30% da base. O restante vai para carboidratos.'
                      : ' Partimos de 45% de carboidratos e limitamos a gordura a 30%. A energia restante vai para carboidratos.'}</li>
                <li>Estimamos 14 g de fibras por 1.000 kcal, com mínimo de 25 g. O ajuste dos treinos registrados afeta apenas as calorias diárias.</li>
              </ul>
            </details>
          </>}
          {!resultado.bloqueio && resultado.avisos.length > 0 && (
            <Aviso tipo="alerta" titulo="Atenção antes de usar">
              {resultado.avisos.map((a) => <p key={a}>{a}</p>)}
            </Aviso>
          )}
          {!aplicado && !resultado.bloqueio && dataSugerida && (
            <button type="button" className="botao-texto" onClick={() => {
              setFim(dataSugerida)
              ir(passoPrazo)
            }}>
              Rever a meta para {dataDaMeta(dataSugerida)}
            </button>
          )}
          {aplicado ? (
            <Aviso tipo="ok" titulo="Formulário preenchido. Nada foi salvo ainda.">
              Revise os valores abaixo e clique em salvar para que passem a valer a partir de hoje.
            </Aviso>
          ) : null}
          <div className="acoes">
            <button type="button" className="botao botao-secundario botao-pequeno" onClick={() => ir(total - 1)}>
              Voltar
            </button>
            <button type="button" className="botao botao-secundario botao-pequeno" onClick={() => ir(0)}>
              Rever respostas
            </button>
            {perda && !marcados.length && medidas.idade >= 18 && <button type="button" className="botao botao-secundario botao-pequeno" onClick={() => ir(passoPrazo)}>
              Rever ritmo e prazo
            </button>}
            {!resultado.bloqueio && <>
              <button type="button" className="botao botao-secundario botao-pequeno" onClick={() => ir(passoEstrategia)}>
                Trocar estratégia
              </button>
              <button type="button" className="botao botao-pequeno" onClick={aplicar} disabled={aplicado || !!foraDaFaixa || editado === null}>
                Usar no formulário
              </button>
            </>}
          </div>
        </div>
      )}
    </details>
  )
}
