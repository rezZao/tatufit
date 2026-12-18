import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api, mensagemDeErro, type PlanoAlimentarLido, type MetaPerda } from '../api'
import { Aviso, Carregando, Icone, Orientacao } from '../componentes/Base'
import { useConta, useContaAtiva } from '../conta'
import {
  dataCurta,
  dataIso,
  fmt,
  gramas,
  lerNumero,
  prepararFoto,
  textoUsosDaIA,
  useDados,
  usosRestantesDaIA,
} from '../util'
import { MetaPeso } from './MetaPeso'
import { QuizMetas, type MetasDoQuiz } from './QuizMetas'

interface RefeicaoForm {
  chave: number
  nome: string
  horario: string
  limite: string
}

const refeicoesIniciais: Omit<RefeicaoForm, 'chave'>[] = [
  { nome: 'Café da manhã', horario: '07:00', limite: '' },
  { nome: 'Lanche da manhã', horario: '10:00', limite: '' },
  { nome: 'Almoço', horario: '12:30', limite: '' },
  { nome: 'Lanche da tarde', horario: '15:30', limite: '' },
  { nome: 'Jantar', horario: '19:00', limite: '' },
  { nome: 'Ceia', horario: '21:30', limite: '' },
]

let proximaChave = 1
const MAX_PDF = 4 * 1024 * 1024

interface CampoMetaProps {
  rotulo: string
  valor: string
  aoMudar: (valor: string) => void
  minimo: number
  maximo: number
  opcional?: boolean
  dica?: string
  curto?: boolean
}

function CampoMeta({ rotulo, valor, aoMudar, minimo, maximo, opcional, dica, curto }: CampoMetaProps) {
  const campo = useRef<HTMLInputElement>(null)
  const id = useId()
  const numero = lerNumero(valor)
  const invalido = (opcional ? valor.trim() : valor) !== '' && (numero === null || numero < minimo || numero > maximo)
  const mensagem = invalido ? `Informe um valor de ${fmt(minimo)} a ${fmt(maximo)}.` : ''

  // A validação nativa leva o foco ao primeiro campo inválido, inclusive no celular.
  useEffect(() => {
    campo.current?.setCustomValidity(mensagem)
  }, [mensagem])

  return (
    <label className={curto ? 'campo campo-curto' : 'campo'}>
      <span id={id}>{rotulo}{opcional && <span className="opcional"> (opcional)</span>}</span>
      <input
        ref={campo}
        inputMode="decimal"
        required={!opcional}
        value={valor}
        aria-labelledby={id}
        aria-describedby={mensagem || dica ? id + '-ajuda' : undefined}
        aria-invalid={invalido}
        onChange={(e) => aoMudar(e.target.value)}
      />
      {(mensagem || dica) && (
        <small id={id + '-ajuda'} className={invalido ? 'erro-meta' : undefined}>{mensagem || dica}</small>
      )}
    </label>
  )
}

function LeituraPorIA({ resumo, aoLer }: {
  resumo: PlanoAlimentarLido | null
  aoLer: (leitura: PlanoAlimentarLido | null) => void
}) {
  const conta = useContaAtiva()
  const { recarregar } = useConta()
  const [confirma, setConfirma] = useState(false)
  const [lendo, setLendo] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const ia = conta.ia
  const usosRestantes = usosRestantesDaIA(ia)

  const campoArquivo = useRef<HTMLInputElement>(null)
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [selecao, setSelecao] = useState('')
  const pdf = arquivo?.type === 'application/pdf' || arquivo?.name.toLowerCase().endsWith('.pdf')

  function escolher(novo: File | undefined) {
    if (!novo) { setArquivo(null); setConfirma(false); return }
    setArquivo(novo)
    setSelecao('')
    setConfirma(false)
    setErro(null)
    aoLer(null)
  }

  async function ler() {
    if (!arquivo || !confirma || lendo) return
    setConfirma(false)
    if (pdf && arquivo.size > MAX_PDF) return setErro('O PDF deve ter até 4 MB. Você pode enviar uma foto do plano.')
    setLendo(true)
    setErro(null)
    try {
      let paginas: string[]
      if (pdf) {
        const { converterPlano, ErroPlano } = await import('./pdfPlano')
        try {
          paginas = await converterPlano(arquivo, selecao)
        } catch (e) {
          setErro(e instanceof ErroPlano ? e.message : 'Não foi possível abrir o PDF. Tente uma cópia sem senha ou uma foto.')
          return
        }
      } else {
        try {
          paginas = [await prepararFoto(arquivo, 2000)]
        } catch {
          setErro('Não foi possível preparar a foto. Tente outra imagem.')
          return
        }
      }
      if (paginas.reduce((total, p) => total + p.length, 0) > Math.ceil(MAX_PDF / 3) * 4)
        return setErro('As imagens ficaram grandes demais. Selecione menos páginas ou outra foto.')
      const r = await api.lerPlanoAlimentar(paginas)
      setArquivo(null)
      if (campoArquivo.current) campoArquivo.current.value = ''
      aoLer(r.leitura)
      void recarregar()
    } catch (e) {
      setErro(mensagemDeErro(e))
    } finally {
      setLendo(false)
    }
  }

  const campos: [string, boolean][] = resumo
    ? [
        ['meta de calorias', resumo.metaCaloriasDia !== null],
        ['limite de carboidratos', resumo.limiteCarboDia !== null],
        ['limite de gorduras', resumo.metaGorduraDia != null],
        ['meta de fibras', resumo.metaFibraDia != null],
        ['meta de proteínas', resumo.metaProteinaDia !== null],
        ['refeições', resumo.refeicoes.length > 0],
      ]
    : []

  const lidos = campos.filter(([, achou]) => achou).map(([nome]) => nome)
  const ausentes = campos.filter(([, achou]) => !achou).map(([nome]) => nome)
  const semHorario = resumo?.refeicoes.some((r) => !r.horario)
  const divisaoIncompleta =
    resumo?.refeicoes.some((r) => r.limiteCarbo !== null) && resumo.refeicoes.some((r) => r.limiteCarbo === null)

  return (
    <details className="cartao importar-plano">
      <summary>Importar plano alimentar com IA</summary>
      {!ia.configurada ? (
        <Aviso tipo="info" titulo="A IA ainda não foi configurada neste servidor">
          {window.location.hostname === 'localhost'
            ? 'Para começar, abra Iniciar-TatuFit.cmd na pasta do TatuFit e cole a chave da Groq. Você também pode preencher as metas manualmente.'
            : 'O servidor precisa de uma chave da GroqCloud. Você pode preencher as metas manualmente.'}
        </Aviso>
      ) : !ia.consentida ? (
        <Aviso tipo="info" titulo="O uso da IA está desativado">
          <Link to="/conta">Ative o consentimento na sua conta</Link> para ler o plano alimentar com IA.
        </Aviso>
      ) : (
        <>
          <p className="texto-apoio">
            Escolha uma foto ou um PDF de até 4 MB. Revise os valores e horários antes de salvar.
          </p>
          <label className="campo">
            <span>Plano alimentar</span>
            <input type="file" accept="image/*,application/pdf" disabled={lendo || usosRestantes === 0}
              onChange={e => escolher(e.target.files?.[0])} ref={campoArquivo} />
          </label>
          {arquivo && <>
            {pdf && <label className="campo">
              <span>Páginas do PDF</span>
              <input type="text" placeholder="Ex. 1, 3, 5" value={selecao} disabled={lendo} maxLength={32}
                onChange={e => { setSelecao(e.target.value); setConfirma(false); setErro(null) }} />
              <small>Escolha até três páginas. Deixe em branco para enviar todas se o PDF tiver até três.</small>
            </label>}
            <label className="marcar">
              <input type="checkbox" disabled={lendo} checked={confirma} onChange={e => setConfirma(e.target.checked)} />
              <span>Autorizo enviar {pdf ? 'as páginas selecionadas como imagens' : 'esta foto'} à GroqCloud.
                Podem conter dados pessoais. O TatuFit não guarda o arquivo.</span>
            </label>
            <button type="button" className="botao" disabled={!confirma || lendo || usosRestantes === 0}
              onClick={() => void ler()}>{lendo ? 'Lendo…' : 'Ler plano com IA'}</button>
          </>}
          <p className="texto-apoio">{textoUsosDaIA(ia)}</p>
        </>
      )}

      {erro && <Aviso tipo="erro">{erro}</Aviso>}
      {resumo && (
        <Aviso tipo="alerta" titulo="Confira o que a IA leu. Nada foi salvo ainda.">
          {lidos.length > 0 ? (
            <>
              <p>O formulário recebeu {lidos.join(', ')}.</p>
              {ausentes.length > 0 && (
                <p>Os campos ausentes mantiveram os valores anteriores. Confira {ausentes.join(', ')}.</p>
              )}
              {semHorario && <p>Complete os horários em branco.</p>}
              {divisaoIncompleta && <p>Complete os carboidratos que faltam ou escolha a divisão em partes iguais.</p>}
            </>
          ) : (
            <p>Nenhum valor foi identificado. O formulário permaneceu como estava.</p>
          )}
          {resumo.observacao}
        </Aviso>
      )}
    </details>
  )
}

export function MetasPagina() {
  const [leitura, setLeitura] = useState<PlanoAlimentarLido | null>(null)
  const { recarregar: recarregarConta } = useConta()
  const { dados: atual, erro: erroCarga, carregando, recarregar } = useDados(() => api.metas(dataIso()), [])
  const [metaPerda, setMetaPerda] = useState<MetaPerda | null>(null)
  const [percentual, setPercentual] = useState('')
  const [calorias, setCalorias] = useState('')
  const [limite, setLimite] = useState('')
  const [gordura, setGordura] = useState('')
  const [fibra, setFibra] = useState('')
  const [proteina, setProteina] = useState('')
  const [personalizada, setPersonalizada] = useState(false)
  const [refeicoes, setRefeicoes] = useState<RefeicaoForm[]>(() =>
    refeicoesIniciais.map((r) => ({ ...r, chave: proximaChave++ })),
  )
  const [erro, setErro] = useState<string | null>(null)
  const [salvo, setSalvo] = useState(false)
  const [enviando, setEnviando] = useState(false)
  // Depois de salvar, o quiz recomeça fechado para não mostrar o aviso de que nada foi salvo.
  const [versaoQuiz, setVersaoQuiz] = useState(0)

  useEffect(() => {
    if (!atual) return
    setMetaPerda(atual.metaPerda ?? null)
    setPercentual(String(atual.percentualTreino ?? ''))
    setCalorias(String(atual.metaCaloriasDia ?? ''))
    setLimite(String(atual.limiteCarboDia ?? ''))
    setGordura(String(atual.metaGorduraDia ?? ''))
    setFibra(String(atual.metaFibraDia ?? ''))
    setProteina(atual.metaProteinaDia === null ? '' : String(atual.metaProteinaDia))
    setPersonalizada(atual.divisaoPersonalizada)
    setRefeicoes(
      atual.refeicoes.map((r) => ({
        chave: proximaChave++,
        nome: r.nome,
        horario: r.horario,
        limite: String(r.limiteCarbo ?? ''),
      })),
    )
  }, [atual])

  useEffect(() => {
    if (!leitura) return
    setErro(null)
    if (leitura.metaCaloriasDia !== null) setCalorias(String(leitura.metaCaloriasDia))
    if (leitura.limiteCarboDia !== null) setLimite(String(leitura.limiteCarboDia))
    if (leitura.metaGorduraDia != null) setGordura(String(leitura.metaGorduraDia))
    if (leitura.metaFibraDia != null) setFibra(String(leitura.metaFibraDia))
    if (leitura.metaProteinaDia !== null) setProteina(String(leitura.metaProteinaDia))
    if (leitura.refeicoes.length > 0) {
      setPersonalizada(leitura.refeicoes.some((r) => r.limiteCarbo !== null))
      setRefeicoes(
        leitura.refeicoes.map((r) => ({
          chave: proximaChave++,
          nome: r.nome,
          // Horário que a IA não achou fica em branco: o formulário exige que o usuário preencha.
          horario: r.horario ?? '',
          limite: r.limiteCarbo === null ? '' : String(r.limiteCarbo),
        })),
      )
    }
    setSalvo(false)
  }, [leitura])

  if (erroCarga) return <Aviso tipo="erro">{erroCarga}</Aviso>
  if (carregando && atual === undefined) return <Carregando />

  const limiteNumero = lerNumero(limite)
  const parteIgual =
    limiteNumero !== null && limiteNumero >= 1 && limiteNumero <= 1000 && refeicoes.length > 0
      ? Math.floor((limiteNumero / refeicoes.length) * 10 + 1e-9) / 10
      : null
  const soma = refeicoes.reduce((s, r) => s + (lerNumero(r.limite) ?? 0), 0)
  const somaPassa = personalizada && limiteNumero !== null && soma > limiteNumero + 1e-9

  function limparRetorno() {
    setSalvo(false)
    setErro(null)
  }

  function usarQuiz(metas: MetasDoQuiz) {
    limparRetorno()
    setMetaPerda(metas.metaPerda)
    setCalorias(String(metas.metaCalorias))
    setGordura(String(metas.metaGordura ?? ''))
    setFibra(String(metas.metaFibra))
    setProteina(String(metas.metaProteina))
    setLimite(metas.limiteCarbo === null ? '' : String(metas.limiteCarbo))
    // Uma nova meta de carboidratos volta para a divisão em partes iguais entre as refeições.
    setPersonalizada(false)
    if (metas.refeicoes)
      setRefeicoes(metas.refeicoes.map((r) => ({ ...r, chave: proximaChave++, limite: '' })))
  }

  const mudar = (chave: number, mudanca: Partial<RefeicaoForm>) =>
    setRefeicoes((lista) => lista.map((r) => (r.chave === chave ? { ...r, ...mudanca } : r)))

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    setSalvo(false)
    if (limiteNumero === null && !lerNumero(calorias)) return setErro('Informe a meta de calorias ou o limite de carboidratos.')
    if (gordura.trim() && lerNumero(gordura) === null) return setErro('Informe um limite de gorduras válido.')
    if (fibra.trim() && lerNumero(fibra) === null) return setErro('Informe uma meta de fibras válida.')
    if (proteina.trim() && lerNumero(proteina) === null) return setErro('Informe uma meta de proteínas válida.')
    if (somaPassa) return setErro('A soma das refeições ultrapassa o limite diário de carboidratos.')

    setEnviando(true)
    setErro(null)
    try {
      await api.salvarMetas({
        metaPerda,
        metaCaloriasDia: lerNumero(calorias),
        percentualTreino: calorias.trim() ? lerNumero(percentual) : null,
        limiteCarboDia: limiteNumero,
        metaGorduraDia: lerNumero(gordura),
        metaFibraDia: lerNumero(fibra),
        metaProteinaDia: lerNumero(proteina),
        divisaoPersonalizada: limiteNumero !== null && personalizada,
        refeicoes: refeicoes.map((r) => ({
          nome: r.nome,
          horario: r.horario,
          limiteCarbo: limiteNumero !== null && personalizada ? lerNumero(r.limite) : null,
        })),
        hoje: dataIso(),
      })
      setLeitura(null)
      setSalvo(true)
      setVersaoQuiz((v) => v + 1)
      await Promise.all([recarregar(), recarregarConta()])
    } catch (e) {
      setErro(mensagemDeErro(e))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <>
      <header className="capa-metas">
        <span>Planejamento</span>
        <h1>Metas da dieta</h1>
        <Orientacao />
      </header>
      <QuizMetas key={versaoQuiz} refeicoesAtuais={refeicoes.length} aoAplicar={usarQuiz} />
      <LeituraPorIA resumo={leitura} aoLer={setLeitura} />
      <form onSubmit={enviar} onChange={limparRetorno}>
        <section className="cartao">
          <h2>Metas diárias</h2>
          {atual ? (
            <p className="texto-apoio">
              Metas em vigor desde {dataCurta(atual.vigenteDesde)}. As alterações valem a partir de hoje.
              Os dias anteriores mantêm as metas de cada data.
            </p>
          ) : (
            <p className="texto-apoio">Preencha suas metas ou revise os valores importados do plano alimentar.</p>
          )}
          {metaPerda && <>
            <MetaPeso meta={metaPerda} data={dataIso()} remover={() => { limparRetorno(); setMetaPerda(null) }} />
            <p className="texto-apoio">Para mudar a quantidade ou o prazo, refaça o quiz. Remover a meta de peso mantém os valores diários.</p>
          </>}
          {atual?.metaPerda && !metaPerda && <p role="status" className="texto-apoio">
            Ao salvar, o plano ficará sem a meta de peso.{' '}
            <button type="button" className="botao-texto" onClick={() => setMetaPerda(atual.metaPerda)}>Desfazer</button>
          </p>}
          <div className="formulario-linha metas-diarias">
            <CampoMeta rotulo="Meta base (kcal por dia)" valor={calorias} aoMudar={setCalorias}
              minimo={1} maximo={50000} opcional={!!limite.trim()} dica="Informe o valor antes do ajuste dos treinos." />
            <CampoMeta opcional rotulo="Limite diário de carboidratos (g)" valor={limite} aoMudar={setLimite} minimo={1} maximo={1000} />
            <CampoMeta
              rotulo="Meta diária de proteínas (g)" valor={proteina} aoMudar={setProteina} minimo={1} maximo={500}
              opcional dica="A meta será dividida igualmente entre as refeições."
            />
            <CampoMeta opcional rotulo="Limite diário de gorduras (g)" valor={gordura} aoMudar={setGordura} minimo={1} maximo={500} />
            <CampoMeta opcional rotulo="Meta diária de fibras (g)" valor={fibra} aoMudar={setFibra} minimo={1} maximo={200} />
          </div>
          {calorias.trim() && (
            <div className="ajuste-treino">
              <label className="campo">
                <span><Icone nome="treino" /> Quanto do treino entra na meta?</span>
                <input type="number" min="0" max="100" step="1" value={percentual} placeholder="0 a 100%"
                  onChange={(e) => setPercentual(e.target.value)} />
              </label>
              <p className="texto-apoio">
                {percentual && Number(percentual) >= 0 && Number(percentual) <= 100
                  ? 'Com ' + percentual + '%, um treino de 300 kcal acrescenta ' + fmt(3 * Number(percentual)) + ' kcal à meta do dia.'
                  : 'Escolha uma porcentagem de 0 a 100. Em branco, os treinos ficam registrados sem alterar a meta.'}
                {' '}As metas em gramas permanecem fixas.
              </p>
            </div>
          )}
        </section>

        <section className="cartao" aria-labelledby="titulo-refeicoes-form">
          <h2 id="titulo-refeicoes-form">Refeições do dia</h2>
          {limiteNumero !== null && <label className="marcar">
            <input type="checkbox" checked={personalizada} onChange={(e) => setPersonalizada(e.target.checked)} />
            <span>
              Ajustar os carboidratos de cada refeição.
            </span>
          </label>}
          {!personalizada && parteIgual !== null && (
            <p className="texto-apoio" role="status">
              Divisão em partes iguais · {gramas(parteIgual)} por refeição
            </p>
          )}
          <ul className="lista-itens">
            {refeicoes.map((r, i) => (
              <li key={r.chave}>
                <div className="formulario-linha linha-refeicao">
                  <label className="campo campo-nome">
                    <span>Refeição {i + 1}</span>
                    <input required maxLength={40} value={r.nome} onChange={(e) => mudar(r.chave, { nome: e.target.value })} />
                  </label>
                  <label className="campo campo-curto campo-horario">
                    <span>Horário</span>
                    <input type="time" required value={r.horario} onChange={(e) => mudar(r.chave, { horario: e.target.value })} />
                  </label>
                  {limiteNumero !== null && (personalizada ? (
                    <CampoMeta
                      rotulo="Carboidratos (g)" valor={r.limite} minimo={0} maximo={1000} curto
                      aoMudar={(limite) => mudar(r.chave, { limite })}
                    />
                  ) : (
                    <p className="parte-igual">{parteIgual === null ? '—' : gramas(parteIgual)}</p>
                  ))}
                  <button
                    type="button"
                    className="botao-icone"
                    disabled={refeicoes.length === 1}
                    onClick={() => {
                      limparRetorno()
                      setRefeicoes((l) => l.filter((x) => x.chave !== r.chave))
                    }}
                    aria-label={`Remover ${r.nome || `refeição ${i + 1}`}`}
                  >
                    <Icone nome="lixeira" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <div className="acoes">
            <button
              type="button"
              className="botao botao-secundario botao-pequeno"
              disabled={refeicoes.length >= 10}
              onClick={() => {
                limparRetorno()
                setRefeicoes((l) => [...l, { chave: proximaChave++, nome: '', horario: '12:00', limite: '' }])
              }}
            >
              <Icone nome="mais" tamanho={18} /> Adicionar refeição
            </button>
          </div>

          {personalizada && limiteNumero !== null && (
            <p className={somaPassa ? 'texto-erro' : 'texto-apoio'} role="status">
              {somaPassa && <Icone nome="alerta" tamanho={18} />} Soma das refeições: {fmt(soma)} g de {fmt(limiteNumero)} g.
              {somaPassa && ` A soma ultrapassa o limite em ${soma - limiteNumero < 0.05 ? 'menos de 0,1 g' : gramas(soma - limiteNumero)}.`}
            </p>
          )}
        </section>

        <section className="cartao">
          {erro && <Aviso tipo="erro">{erro}</Aviso>}
          {salvo && (
            <Aviso tipo="ok" titulo="Metas salvas">
              <Link className="botao-texto" to="/dieta">Ver a dieta do dia</Link>
            </Aviso>
          )}
          <button className="botao botao-largo" disabled={enviando}>
            {enviando ? 'Salvando…' : atual ? 'Salvar alteração' : 'Salvar metas'}
          </button>
        </section>
      </form>
    </>
  )
}
