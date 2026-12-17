// Ilustrações CC0 e origem de cada posição em docs/EXERCICIOS.md.
export function Movimento({ codigo, segunda = true }: { codigo: string; segunda?: boolean }) {
  return <img className="movimento" loading="lazy" decoding="async" alt=""
    src={'/exercicios/' + codigo + (segunda ? '-fim.webp' : '-inicio.webp')} />
}
