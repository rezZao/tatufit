import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs'
import worker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'

GlobalWorkerOptions.workerSrc = worker

export class ErroPlano extends Error {}

export async function converterPlano(arquivo: File, selecao: string): Promise<string[]> {
  const tarefa = getDocument({
    data: await arquivo.arrayBuffer(),
    maxImageSize: 24_000_000,
    stopAtErrors: true,
    useWasm: false,
  })
  try {
    const pdf = await tarefa.promise
    if (!selecao.trim() && pdf.numPages > 3)
      throw new ErroPlano('Este PDF tem ' + pdf.numPages + ' páginas. Indique até três para enviar.')
    const numeros = selecao.trim()
      ? selecao.split(',').map(n => /^\d+$/.test(n.trim()) ? Number(n) : 0)
      : Array.from({ length: pdf.numPages }, (_, i) => i + 1)
    if (numeros.length > 3 || new Set(numeros).size !== numeros.length ||
        numeros.some(n => n < 1 || n > pdf.numPages))
      throw new ErroPlano('Escolha até três páginas diferentes de 1 a ' + pdf.numPages + ', separadas por vírgulas.')

    const imagens: string[] = []
    for (const numero of numeros) {
      const pagina = await pdf.getPage(numero)
      const natural = pagina.getViewport({ scale: 1 })
      const viewport = pagina.getViewport({ scale: 1800 / Math.max(natural.width, natural.height) })
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(viewport.width)
      canvas.height = Math.ceil(viewport.height)
      await pagina.render({ canvas, viewport, background: '#fff' }).promise
      imagens.push(canvas.toDataURL('image/jpeg', 0.86).split(',')[1])
      pagina.cleanup()
      canvas.width = 0
    }
    return imagens
  } finally {
    await tarefa.destroy()
  }
}
