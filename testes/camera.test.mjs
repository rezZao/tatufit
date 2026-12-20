import { test } from 'node:test'
import assert from 'node:assert/strict'
import { iniciarCamera } from '../frontend/src/camera.ts'

function simular(t, obterFluxo) {
  const anterior = Object.getOwnPropertyDescriptor(navigator, 'mediaDevices')
  const getUserMedia = t.mock.fn(obterFluxo)
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } })
  t.after(() => {
    if (anterior) Object.defineProperty(navigator, 'mediaDevices', anterior)
    else delete navigator.mediaDevices
  })
  return getUserMedia
}

test('a câmera pede apenas vídeo e libera todas as faixas ao fechar', async t => {
  const parar = t.mock.fn()
  const fluxo = { getTracks: () => [{ stop: parar }, { stop: parar }] }
  const abrir = simular(t, async () => fluxo)
  const controle = new AbortController()
  const video = { play: t.mock.fn() }
  await iniciarCamera(video, controle.signal)
  const [opcoes] = abrir.mock.calls[0].arguments
  assert.equal(opcoes.audio, false)
  assert.equal(opcoes.video.facingMode.ideal, 'environment')
  assert.equal(video.srcObject, fluxo)
  assert.equal(video.play.mock.callCount(), 1)
  controle.abort()
  assert.equal(parar.mock.callCount(), 2)
  assert.equal(video.srcObject, null)
})

test('cancelar enquanto aguarda a permissão encerra a câmera mesmo se ela abrir depois', async t => {
  const parar = t.mock.fn()
  const controle = new AbortController()
  const video = { play: t.mock.fn() }
  const permissao = Promise.withResolvers()
  const abrir = simular(t, () => permissao.promise)
  const iniciando = iniciarCamera(video, controle.signal)
  await Promise.resolve()
  assert.equal(abrir.mock.callCount(), 1)
  controle.abort()
  permissao.resolve({ getTracks: () => [{ stop: parar }] })
  await iniciando
  assert.equal(parar.mock.callCount(), 1)
  assert.equal(video.play.mock.callCount(), 0)
})

test('falha ao exibir a imagem também libera a câmera', async t => {
  const parar = t.mock.fn()
  simular(t, async () => ({ getTracks: () => [{ stop: parar }] }))
  const video = { play: async () => { throw new Error('sem imagem') } }
  await assert.rejects(iniciarCamera(video, new AbortController().signal), /sem imagem/)
  assert.equal(parar.mock.callCount(), 1)
  assert.equal(video.srcObject, null)
})
