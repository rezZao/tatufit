// A sessão fica limitada à janela de captura. Uma permissão concedida após o cancelamento
// também precisa encerrar as faixas, sem exibir nem enviar imagens.
export async function iniciarCamera(video: HTMLVideoElement, sinal: AbortSignal) {
  await Promise.resolve()
  if (sinal.aborted) return
  const fluxo = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
  })
  function parar() {
    for (const faixa of fluxo.getTracks()) faixa.stop()
    if (video.srcObject === fluxo) video.srcObject = null
  }
  if (sinal.aborted) return parar()
  sinal.addEventListener('abort', parar, { once: true })
  try {
    video.srcObject = fluxo
    await video.play()
  } catch (e) {
    sinal.removeEventListener('abort', parar)
    parar()
    throw e
  }
}

export async function fotografar(video: HTMLVideoElement): Promise<File> {
  const tela = document.createElement('canvas')
  tela.width = video.videoWidth
  tela.height = video.videoHeight
  const contexto = tela.getContext('2d')
  if (!contexto || !tela.width || !tela.height) throw new Error('Câmera indisponível.')
  contexto.drawImage(video, 0, 0)
  const imagem = await new Promise<Blob | null>(resolve => tela.toBlob(resolve, 'image/jpeg', 0.92))
  if (!imagem) throw new Error('Falha na captura.')
  return new File([imagem], 'foto.jpg', { type: 'image/jpeg' })
}
