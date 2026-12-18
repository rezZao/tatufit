import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { DiaHistorico } from '../api'
import { dataCurta, diaDaSemana, fmt } from '../util'

// gráficos do histórico, com a mesma informação em tabela logo abaixo

// A largura do desenho acompanha a do cartão, para o texto manter 12 px também no celular.
const LARGURA_PADRAO = 640
const A = 230
const M = { esq: 40, dir: 12, topo: 26, base: 34 }
const AREA_A = A - M.topo - M.base

function useLarguraDoDesenho() {
  const area = useRef<HTMLDivElement>(null)
  const [largura, setLargura] = useState(LARGURA_PADRAO)
  useLayoutEffect(() => {
    const el = area.current
    if (!el) return
    const medir = () => { if (el.clientWidth > 0) setLargura(Math.max(260, Math.round(el.clientWidth))) }
    medir()
    const observador = new ResizeObserver(medir)
    observador.observe(el)
    return () => observador.disconnect()
  }, [])
  return [area, largura] as const
}

function topoLimpo(valor: number): number {
  if (valor <= 0) return 10
  const passo = Math.pow(10, Math.floor(Math.log10(valor)))
  const candidatos = [1, 1.5, 2, 2.5, 3, 4, 5, 10].map((m) => m * passo)
  return candidatos.find((c) => c >= valor) ?? valor
}

function Moldura({
  titulo,
  dias,
  topo,
  piso = 0,
  unidade,
  dica,
  legenda,
  children,
}: {
  titulo: string
  dias: DiaHistorico[]
  topo: number
  piso?: number
  unidade: string
  dica: (dia: DiaHistorico) => ReactNode
  legenda: ReactNode
  children: (y: (valor: number) => number, x: (indice: number) => number, faixa: number) => ReactNode
}) {
  const [ativo, setAtivo] = useState<number | null>(null)
  const [area, L] = useLarguraDoDesenho()
  const AREA_L = L - M.esq - M.dir
  const faixa = AREA_L / dias.length
  const x = (i: number) => M.esq + faixa * i + faixa / 2
  const y = (v: number) => M.topo + AREA_A - ((v - piso) / (topo - piso)) * AREA_A
  const marcas = [0, 0.25, 0.5, 0.75, 1].map((p) => piso + (topo - piso) * p)
  // Cada rótulo de data precisa de uns 40 px.
  const pulo = Math.max(Math.ceil(dias.length / 8), Math.ceil(40 / faixa))

  return (
    <figure className="grafico">
      <figcaption>
        <strong>{titulo}</strong>
        <div className="grafico-legenda">{legenda}</div>
      </figcaption>
      <div className="grafico-area" ref={area}>
        <svg viewBox={`0 0 ${L} ${A}`} role="group" aria-label={titulo}>
          {marcas.map((m) => (
            <g key={m}>
              <line className="grafico-grade" x1={M.esq} x2={L - M.dir} y1={y(m)} y2={y(m)} />
              <text className="grafico-eixo" x={M.esq - 6} y={y(m) + 4} textAnchor="end">
                {fmt(m)}
              </text>
            </g>
          ))}
          <line className="grafico-base" x1={M.esq} x2={L - M.dir} y1={y(piso)} y2={y(piso)} />
          <text className="grafico-eixo" x={2} y={11} textAnchor="start">
            {unidade}
          </text>

          {children(y, x, faixa)}

          {dias.map((d, i) => (
            <g key={d.data}>
              {i % pulo === 0 && (
                <text className="grafico-eixo" x={x(i)} y={A - 18} textAnchor="middle">
                  {dias.length <= 8 && pulo === 1 ? diaDaSemana(d.data) : dataCurta(d.data)}
                </text>
              )}
              {dias.length <= 8 && pulo === 1 && (
                <text className="grafico-eixo" x={x(i)} y={A - 4} textAnchor="middle">
                  {dataCurta(d.data)}
                </text>
              )}
              <rect
                className="grafico-toque"
                x={M.esq + faixa * i}
                y={M.topo}
                width={faixa}
                height={AREA_A}
                tabIndex={0}
                role="img"
                aria-label={`${dataCurta(d.data)}`}
                onMouseEnter={() => setAtivo(i)}
                onMouseLeave={() => setAtivo(null)}
                onFocus={() => setAtivo(i)}
                onBlur={() => setAtivo(null)}
              />
            </g>
          ))}
        </svg>
        {ativo !== null && (
          <div
            className="grafico-dica"
            role="status"
            style={{ left: `${(x(ativo) / L) * 100}%`, transform: `translateX(${ativo > dias.length / 2 ? '-105%' : '5%'})` }}
          >
            <strong>
              {diaDaSemana(dias[ativo].data)}, {dataCurta(dias[ativo].data)}
            </strong>
            {dica(dias[ativo])}
          </div>
        )}
      </div>
    </figure>
  )
}

export function GraficoCarbo({ dias }: { dias: DiaHistorico[] }) {
  const maior = Math.max(...dias.map((d) => Math.max(d.carboConsumido, d.carboLimite ?? 0)), 1)
  const topo = topoLimpo(maior * 1.05)

  return (
    <Moldura
      titulo="Carboidratos por dia"
      dias={dias}
      topo={topo}
      unidade="g"
      legenda={
        <>
          <span><i className="chave chave-serie" /> Consumo</span>
          <span><i className="chave chave-critico" /> Acima do limite</span>
          <span><i className="chave chave-linha" /> Limite diário</span>
        </>
      }
      dica={(d) => (
        <>
          <span>Consumo: {fmt(d.carboConsumido)} g</span>
          {d.carboLimite !== null && <span>Limite: {fmt(d.carboLimite)} g</span>}
          {d.limiteUltrapassado && <span>Limite ultrapassado</span>}
        </>
      )}
    >
      {(y, x, faixa) => {
        const largura = Math.min(24, Math.max(4, faixa - 4))
        return (
          <>
            {dias.map((d, i) => {
              if (d.carboConsumido <= 0) return null
              const alto = y(0) - y(d.carboConsumido)
              const raio = Math.min(4, alto, largura / 2)
              const esq = x(i) - largura / 2
              return (
                <path
                  key={d.data}
                  className={d.limiteUltrapassado ? 'marca-critico' : 'marca-serie'}
                  d={`M${esq},${y(0)} V${y(d.carboConsumido) + raio} q0,${-raio} ${raio},${-raio} H${esq + largura - raio} q${raio},0 ${raio},${raio} V${y(0)} Z`}
                />
              )
            })}
            {dias.map(
              (d, i) =>
                d.carboLimite !== null && (
                  <line
                    key={d.data}
                    className="marca-limite"
                    x1={x(i) - faixa / 2 + 1}
                    x2={x(i) + faixa / 2 - 1}
                    y1={y(d.carboLimite)}
                    y2={y(d.carboLimite)}
                  />
                ),
            )}
          </>
        )
      }}
    </Moldura>
  )
}
