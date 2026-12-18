import { useState, type ReactNode } from 'react'
import { Aviso } from '../componentes/Base'
import { fmt, lerNumero } from '../util'
import {
  calcularMetas,
  limitesQuiz,
  refeicoesParaQuantidade,
  respostasValidas,
  type Atividade,
  type Cuidado,
  type Objetivo,
  type RefeicaoSugerida,
  type ResultadoQuiz,
  type Sexo,
} from './calculoMetas'

export interface MetasDoQuiz {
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
  { valor: 'perder', rotulo: 'Perder peso', detalhe: 'A meta fica 20% abaixo do gasto estimado.' },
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

const opcoesCarbo: Opcao<'sim' | 'nao'>[] = [
  { valor: 'sim', rotulo: 'Sim', detalhe: 'O cálculo parte de 45% das calorias e considera as metas de proteínas e gorduras.' },
  { valor: 'nao', rotulo: 'Não', detalhe: 'O campo de carboidratos fica em branco. Você pode preenchê-lo depois.' },
]

const cuidados: Opcao<Cuidado>[] = [
  { valor: 'gestacao', rotulo: 'Estou gestante ou amamentando' },
  { valor: 'condicao', rotulo: 'Tenho uma condição de saúde em acompanhamento', detalhe: 'Por exemplo, diabetes, doença renal ou cardíaca.' },
  { valor: 'transtorno', rotulo: 'Tenho ou já tive transtorno alimentar' },
]

const TOTAL_PERGUNTAS = 7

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

function Medida({ rotulo, valor, aoMudar, minimo, maximo }: {
  rotulo: string
  valor: string
  aoMudar: (valor: string) => void
  minimo: number
  maximo: number
}) {
  const numero = lerNumero(valor)
  const invalido = valor.trim() !== '' && (numero === null || numero < minimo || numero > maximo)
  return (
    <label className="campo campo-curto">
      <span>{rotulo}</span>
      <input inputMode="decimal" value={valor} aria-invalid={invalido} onChange={(e) => aoMudar(e.target.value)} />
      <small className={invalido ? 'erro-meta' : undefined}>De {fmt(minimo)} a {fmt(maximo)}</small>
    </label>
  )
}

export function QuizMetas({ refeicoesAtuais, aoAplicar }: {
  refeicoesAtuais: number
  aoAplicar: (metas: MetasDoQuiz) => void
}) {
  const [passo, setPasso] = useState(0)
  const [objetivo, setObjetivo] = useState<Objetivo | ''>('')
  const [sexo, setSexo] = useState<Sexo | ''>('')
  const [idade, setIdade] = useState('')
  const [altura, setAltura] = useState('')
  const [peso, setPeso] = useState('')
  const [atividade, setAtividade] = useState<Atividade | ''>('')
  const [carbo, setCarbo] = useState<'sim' | 'nao' | ''>('')
  const [refeicoes, setRefeicoes] = useState<string>('manter')
  const [marcados, setMarcados] = useState<Cuidado[]>([])
  const [aplicado, setAplicado] = useState(false)

  const medidas = { idade: lerNumero(idade) ?? NaN, alturaCm: lerNumero(altura) ?? NaN, pesoKg: lerNumero(peso) ?? NaN }
  const respondido = [
    objetivo !== '',
    sexo !== '',
    respostasValidas(medidas),
    atividade !== '',
    carbo !== '',
    refeicoes !== '',
    true,
  ]

  let resultado: ResultadoQuiz | null = null
  if (passo === TOTAL_PERGUNTAS && objetivo && sexo && atividade && carbo)
    resultado = calcularMetas({ objetivo, sexo, atividade, controlarCarbo: carbo === 'sim', cuidados: marcados, ...medidas })

  function ir(novo: number) {
    setAplicado(false)
    setPasso(novo)
  }

  function aplicar() {
    if (!resultado) return
    aoAplicar({
      metaCalorias: resultado.metaCalorias,
      metaProteina: resultado.metaProteina,
      metaGordura: resultado.metaGordura,
      metaFibra: resultado.metaFibra,
      limiteCarbo: resultado.limiteCarbo,
      refeicoes: refeicoes === 'manter' ? null : refeicoesParaQuantidade(Number(refeicoes)),
    })
    setAplicado(true)
  }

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
        <p className="texto-apoio">Usadas só neste cálculo. Nada fica guardado.</p>
        <div className="formulario-linha">
          <Medida rotulo="Idade (anos)" valor={idade} aoMudar={setIdade} {...limitesQuiz.idade} />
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
    ['Quer acompanhar um limite de carboidratos?', <Escolha nome="quiz-carbo" opcoes={opcoesCarbo} valor={carbo} aoEscolher={setCarbo} />],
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
        <p className="texto-apoio">Opcional. Marque as que valem. O quiz calcula mesmo assim e mostra um aviso.</p>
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

  return (
    <details className="cartao importar-plano quiz-metas">
      <summary>Montar metas com um quiz</summary>
      {resultado === null ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (respondido[passo]) ir(passo + 1)
          }}
        >
          <fieldset className="quiz-pergunta">
            <legend>
              <small>Pergunta {passo + 1} de {TOTAL_PERGUNTAS}</small>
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
              {passo === TOTAL_PERGUNTAS - 1 ? 'Ver resultado' : 'Próxima'}
            </button>
          </div>
        </form>
      ) : (
        <div className="quiz-resultado">
          <h3>Sugestão de metas</h3>
          <dl className="quiz-numeros">
            <div><dt>Meta base</dt><dd>{fmt(resultado.metaCalorias)} kcal</dd></div>
            <div><dt>Proteínas</dt><dd>{fmt(resultado.metaProteina)} g</dd></div>
            <div><dt>Gorduras</dt><dd>{resultado.metaGordura === null ? 'revisar' : 'até ' + fmt(resultado.metaGordura) + ' g'}</dd></div>
            <div><dt>Fibras</dt><dd>{fmt(resultado.metaFibra)} g</dd></div>
            <div><dt>Carboidratos</dt><dd>{resultado.limiteCarbo === null ? (carbo === 'sim' ? 'revisar' : 'sem limite') : `${fmt(resultado.limiteCarbo)} g`}</dd></div>
          </dl>
          <p className="texto-apoio">
            Gasto em repouso estimado de {fmt(resultado.basal)} kcal (Mifflin-St Jeor) e gasto diário de{' '}
            {fmt(resultado.gasto)} kcal, sem os treinos. É uma estimativa média e não mede o seu gasto real.
          </p>
          <p className="texto-apoio">
            As fibras são estimadas em 14 g por 1.000 kcal, com mínimo de 25 g por dia.
            As gorduras ficam em até 30% das calorias de base. O treino altera apenas as calorias do dia.
          </p>
          {resultado.avisos.length > 0 && (
            <Aviso tipo="alerta" titulo="Atenção antes de usar">
              {resultado.avisos.map((a) => <p key={a}>{a}</p>)}
            </Aviso>
          )}
          {aplicado ? (
            <Aviso tipo="ok" titulo="Formulário preenchido. Nada foi salvo ainda.">
              Revise os valores abaixo e clique em salvar para que passem a valer a partir de hoje.
            </Aviso>
          ) : null}
          <div className="acoes">
            <button type="button" className="botao botao-secundario botao-pequeno" onClick={() => ir(TOTAL_PERGUNTAS - 1)}>
              Voltar
            </button>
            <button type="button" className="botao botao-secundario botao-pequeno" onClick={() => ir(0)}>
              Refazer
            </button>
            <button type="button" className="botao botao-pequeno" onClick={aplicar} disabled={aplicado}>
              Usar no formulário
            </button>
          </div>
        </div>
      )}
    </details>
  )
}
