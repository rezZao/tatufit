import { useState } from 'react'
import { fmt, lerNumero } from '../util'
import { energia, redistribuir, type Distribuicao, type Macro } from './calculoMetas'

const nomes = { proteina: 'Proteínas', carbo: 'Carboidratos', gordura: 'Gorduras' }
const campos: Macro[] = ['proteina', 'carbo', 'gordura']

export function AjusteMacros({ kcal, macros, aoAlterar, aoRestaurar, personalizado, aplicado }: {
  kcal: number
  macros: Distribuicao
  aoAlterar: (d: Distribuicao | null) => void
  aoRestaurar: () => void
  personalizado: boolean
  aplicado: boolean
}) {
  const [percentual, setPercentual] = useState(false)
  const [edicao, editar] = useState<{ campo: Macro; texto: string } | null>(null)
  const calcular = (campo: Macro, texto: string) =>
    redistribuir(kcal, macros, campo, lerNumero(texto) ?? NaN, percentual)
  const incorreto = edicao && !calcular(edicao.campo, edicao.texto)
  return (
    <details className="ajuste-macros" open={personalizado || undefined}>
      <summary>Ajustar distribuição</summary>
      <fieldset disabled={aplicado}>
        <legend className="so-leitor">Distribuição dos macronutrientes</legend>
        <div className="unidades-macro">
          {[false, true].map(p => (
            <button type="button" key={String(p)} aria-pressed={percentual === p} disabled={!!incorreto}
              onClick={() => { editar(null); setPercentual(p) }}>{p ? 'Porcentagem' : 'Gramas'}</button>
          ))}
        </div>
        <p className="texto-apoio">
          Ao editar proteína ou gordura, o quiz recalcula os carboidratos. Ao editar carboidratos, recalcula a gordura.
        </p>
        <div className="formulario-linha">
          {campos.map(campo => {
            const proporcao = macros[campo] * energia[campo] * 100 / kcal
            const ativo = edicao?.campo === campo
            return (
              <label className="campo" key={campo}>
                <span>{nomes[campo]} ({percentual ? '%' : 'g'})</span>
                <input inputMode="decimal" aria-invalid={ativo && !!incorreto}
                  disabled={!!incorreto && !ativo}
                  value={ativo ? edicao.texto : fmt(percentual ? proporcao : macros[campo])}
                  onBlur={() => { if (!incorreto) editar(null) }}
                  onChange={e => {
                    editar({ campo, texto: e.target.value })
                    aoAlterar(calcular(campo, e.target.value))
                  }} />
                <small>{percentual ? fmt(macros[campo]) + ' g' : fmt(proporcao) + '% da base'}</small>
              </label>
            )
          })}
        </div>
        {incorreto && <p className="erro-meta" role="alert">Esse valor não cabe na meta. Corrija o campo ou restaure a sugestão.</p>}
        <button type="button" className="botao-texto" onClick={() => { editar(null); aoRestaurar() }}>
          Restaurar sugestão
        </button>
      </fieldset>
    </details>
  )
}
