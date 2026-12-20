// Teste local com o MongoDB (Mongo__ConexaoUrl) e um substituto HTTP da GroqCloud. Execute após dotnet build.
// Usa um banco descartável tatufit_teste_node_*; os testes em C# apagam os bancos tatufit_teste_* que sobrarem.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { mkdtemp, readFile, realpath, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { setTimeout as esperar } from 'node:timers/promises'

async function ouvir(servidor) {
  servidor.listen(0, '127.0.0.1')
  await once(servidor, 'listening')
  return 'http://127.0.0.1:' + servidor.address().port
}

const banco = 'tatufit_teste_node_' + randomUUID().slice(0, 8)

async function iniciarApi(pasta, provedor, testar = false) {
  const reserva = createServer()
  const url = await ouvir(reserva)
  await new Promise(resolve => reserva.close(resolve))
  const processo = spawn('dotnet', [process.env.TATUFIT_DLL_TESTE || 'bin/Debug/net10.0/DoceControle.dll'], {
    cwd: new URL('../backend/DoceControle.Api/', import.meta.url),
    windowsHide: true,
    env: {
      ...process.env, ASPNETCORE_ENVIRONMENT: 'Development', ASPNETCORE_URLS: url,
      Hospedagem__Local: 'true', Hospedagem__AbrirNavegador: 'false',
      Dados__Pasta: pasta, Mongo__ConexaoUrl: process.env.Mongo__ConexaoUrl, Mongo__NomeBanco: banco,
      CodigoBarras__UrlBase: provedor + '/', IA__AtivarGroq: String(testar), IA__Simulador: provedor + '/openai/v1/', GROQ_API_KEY: randomUUID(),
      IA__LimiteDiarioGratuito: '2', IA__TempoLimiteSegundos: '5',
    },
  })
  let log = ''
  for (const canal of [processo.stdout, processo.stderr]) canal.on('data', dados => { log += dados })
  const encerrar = async () => {
    if (processo.exitCode !== null || processo.signalCode !== null) return
    const fim = once(processo, 'exit')
    processo.kill()
    await fim
  }
  for (let i = 0; i < 150 && processo.exitCode === null; i++) {
    if ((await fetch(url + '/saude').catch(() => null))?.ok) return { url, encerrar }
    await esperar(200)
  }
  await encerrar()
  throw new Error('API indisponível. Confira o build. ' + log.slice(-1000))
}

test('TatuFit com base descartável', { skip: !process.env.Mongo__ConexaoUrl && 'defina Mongo__ConexaoUrl' }, async t => {
  const raiz = await realpath(tmpdir())
  const pasta = await mkdtemp(join(raiz, 'DoceControle-teste-'))
  const pedidos = []
  const ia = createServer(async (req, res) => {
    if (req.url.startsWith('/api/v2/product/')) {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ product: { product_name: 'Teste', nutriments: { 'energy-kcal_100g': 183, fiber_100g: 2.5 } } }))
      return
    }
    let dados = ''
    for await (const parte of req) dados += parte
    assert.equal(req.url, '/openai/v1/chat/completions')
    assert.match(req.headers.authorization ?? '', /^Bearer [0-9a-f-]{36}$/)
    const pedido = JSON.parse(dados)
    assert.equal(pedido.model, 'qwen/qwen3.8-27b')
    assert.equal(pedido.response_format.json_schema.strict, true)
    assert.equal(pedido.reasoning_effort, 'none')
    if (pedido.messages[1].content[0].text === 'simular limite') {
      res.writeHead(429)
      res.end('detalhe privado')
      return
    }
    pedidos.push(pedido)
    const campos = pedidos.at(-1).response_format.json_schema.schema.properties
    // O teste de partida da GroqCloud espera só o arroz; as refeições do teste trazem também alimentos novos.
    const partida = pedido.messages[1].content[0].text === '100 g de arroz branco cozido'
    const revisao = campos.itens?.items.properties.acao
    const mensagem = revisao && JSON.parse(pedido.messages[1].content[0].text).mensagem
    const texto = JSON.stringify(revisao ? {
      itens: mensagem === 'sem mudança' ? [] :
        mensagem === 'inválida' ? [{ acao: 'remover', numero: 99 }] :
        mensagem === 'mais arroz' ? [{ acao: 'adicionar', numero: 0, descricao: 'Arroz', alimentoBase: 'Arroz branco cozido', quantidadeG: 90 }] :
        mensagem === 'só 70 g' ? [{ acao: 'quantidade', numero: 2, quantidadeG: 70 }] : [
          { acao: 'trocar', numero: 2, descricao: 'Arroz', alimentoBase: 'Arroz branco cozido', quantidadeG: 120 },
          { acao: 'remover', numero: 4 },
        ],
    } : campos.itens ? {
      itens: [
        { descricao: 'Arroz', alimentoBase: 'Arroz branco cozido', quantidadeG: 100 },
        {
          descricao: 'Coxinha', alimentoBase: null, quantidadeG: 0, nomeNovo: 'Coxinha de frango', categoria: 'Outros',
          carboPor100g: 32.6, proteinaPor100g: 9.6, fibraPor100g: 2.7, gorduraPor100g: 13.4, porcaoPadraoG: 80, porcaoDescricao: '1 unidade média',
        },
        {
          descricao: 'Arroz soltinho', alimentoBase: null, quantidadeG: 80, nomeNovo: 'arroz branco cozido', categoria: 'Outros',
          carboPor100g: 28, proteinaPor100g: 2.5, gorduraPor100g: 0.2, porcaoPadraoG: 100, porcaoDescricao: '4 colheres',
        },
        {
          descricao: 'Mistério', alimentoBase: null, quantidadeG: 50, nomeNovo: 'Mistério', categoria: 'Outros',
          carboPor100g: 90, proteinaPor100g: 20, gorduraPor100g: 5, porcaoPadraoG: 50, porcaoDescricao: '1 porção',
        },
      ].slice(0, partida ? 1 : 4),
    } : campos.caloriasPor100g ? {
      nome: 'Teste', categoria: 'Outros', carboPor100g: 10, proteinaPor100g: 4, caloriasPor100g: 83,
      gorduraPor100g: 3, porcaoPadraoG: 80, porcaoDescricao: 'Uma unidade', observacao: null,
    } : {
      metaCaloriasDia: 2200, limiteCarboDia: 140, metaProteinaDia: null, metaGorduraDia: 70, metaFibraDia: 34, observacao: null,
      refeicoes: [{ nome: ' Almoço ', horario: '25:30', limiteCarbo: 70 }],
    })
    res.writeHead(200, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({
      choices: [{ message: { role: 'assistant', content: texto }, finish_reason: 'stop' }],
    }))
  })
  let api
  t.after(async () => {
    await api?.encerrar()
    ia.close()
    if (dirname(await realpath(pasta)) === raiz) await rm(pasta, { recursive: true, maxRetries: 3 })
  })
  const provedor = await ouvir(ia)
  api = await iniciarApi(pasta, provedor, true)
  assert.equal(pedidos.length, 1)
  assert.equal(pedidos.shift().messages[1].content[0].text, '100 g de arroz branco cozido')
  let cookie = ''
  async function chamar(metodo, rota, dados, status = 200) {
    const resposta = await fetch(api.url + '/api' + rota, {
      method: metodo, headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify(dados),
    })
    const texto = await resposta.text()
    assert.equal(resposta.status, status, metodo + ' ' + rota + ' ' + texto.slice(0, 250))
    const sessao = resposta.headers.get('set-cookie')
    if (sessao) {
      assert.match(sessao, /httponly/i)
      cookie = sessao.split(';')[0]
    }
    return texto ? JSON.parse(texto) : null
  }

  const conta = {
    nome: 'Exemplo', email: 'teste@example.org', senha: randomUUID(), consentimentoDadosSaude: true, maiorDeIdade: true, versaoTermos: 2,
  }
  const dia = '2025-01-02'
  const metas = {
    hoje: dia, limiteCarboDia: 101, metaProteinaDia: 60, metaGorduraDia: 65, metaFibraDia: 28,
    refeicoes: [{ nome: 'Jantar', horario: '19:00' }, { nome: 'Café', horario: '07:00' }, { nome: 'Almoço', horario: '12:00' }],
  }
  await t.test('cadastro, consentimento obrigatório e sessão', async () => {
    await chamar('GET', '/conta', undefined, 401)
    assert.equal((await chamar('POST', '/conta/cadastro', { ...conta, versaoTermos: 1 }, 400)).codigo, 'termos_desatualizados')
    await chamar('POST', '/conta/cadastro', { ...conta, consentimentoDadosSaude: false }, 400)
    assert.equal((await chamar('POST', '/conta/cadastro', { ...conta, maiorDeIdade: false }, 400)).codigo, 'sem_maioridade')
    await chamar('POST', '/conta/cadastro', conta)
    const criada = await chamar('GET', '/conta')
    assert.equal(criada.temPlanoAlimentar, false)
    assert.equal(criada.termosPendentes, false)
    assert.equal((await chamar('GET', '/dia?data=' + dia)).planoAlimentar, null)
  })
  await t.test('calorias sem limite de carboidratos e alimento com kcal do rótulo', async () => {
    const codigo = await chamar('GET', '/alimentos/codigo/7894900011517')
    assert.equal(codigo.proposta.caloriasPor100g, 183)
    assert.equal(codigo.proposta.fibraPor100g, 2.5)
    const hoje = '2024-12-31'
    const base = { ...metas, hoje, limiteCarboDia: null }
    await chamar('PUT', '/metas', base, 400)
    await chamar('PUT', '/metas', { ...base, metaCaloriasDia: 2000 })
    const alimento = await chamar('POST', '/alimentos', { nome: 'Produto do teste', origem: 'Manual',
      carboPor100g: 30, proteinaPor100g: 4, gorduraPor100g: 1, caloriasPor100g: 158, porcaoPadraoG: 100 })
    const r = await chamar('POST', '/refeicoes', { dataHora: hoje + 'T07:15', refeicao: 'Café',
      itens: [{ alimentoId: alimento.id, quantidadeG: 50 }] })
    assert.deepEqual(r.avisos, [])
    const painel = await chamar('GET', '/dia?data=' + hoje)
    assert.equal(painel.caloriasConsumidas, 79)
    assert.equal(painel.fibraIncompleta, true)
    assert.equal(r.registro.itens[0].fibra, null)
    const produto = { nome: 'Com fibras', origem: 'Manual', carboPor100g: 25, proteinaPor100g: 2, gorduraPor100g: 1, porcaoPadraoG: 50 }
    await chamar('POST', '/alimentos', { ...produto, fibraPor100g: 101 }, 400)
    const comFibra = await chamar('POST', '/alimentos', { ...produto, fibraPor100g: 3 })
    const misto = await chamar('POST', '/refeicoes', { dataHora: hoje + 'T09:15', refeicao: 'Café',
      itens: [{ alimentoId: comFibra.id, quantidadeG: 50 }, { alimentoId: alimento.id, quantidadeG: 25 }] })
    assert.equal(misto.registro.totalFibra, 1.5)
    assert.equal(misto.registro.fibraIncompleta, true)
    await chamar('DELETE', '/refeicoes/' + misto.registro.id)
    assert.equal(painel.carboLimite, null)
    assert.equal(painel.metaFinal, 2000)
    assert.equal(painel.refeicoes[0].limiteCarbo, null)
    assert.deepEqual(painel.refeicoes[0].exemplos, [])
  })
  await t.test('metas manuais, divisão, vigência e validações', async () => {
    await chamar('PUT', '/metas', { ...metas, hoje: '2025-01-01', limiteCarboDia: 90, metaFibraDia: null })
    await chamar('PUT', '/metas', { ...metas, limiteCarboDia: 120 })
    const plano = await chamar('PUT', '/metas', metas)
    assert.deepEqual(plano.refeicoes.map(r => r.limiteCarbo), [33.6, 33.6, 33.6])
    assert.equal(plano.refeicoes[0].nome, 'Café')
    assert.equal(plano.refeicoes[0].metaProteina, 20)
    assert.equal(plano.metaGorduraDia, 65)
    assert.equal(plano.metaFibraDia, 28)
    await chamar('PUT', '/metas', { ...metas, metaFibraDia: 0 }, 400)
    await chamar('PUT', '/metas', { ...metas, metaGorduraDia: 501 }, 400)
    await chamar('PUT', '/metas', { ...metas, divisaoPersonalizada: true,
      refeicoes: metas.refeicoes.map(r => ({ ...r, limiteCarbo: 40 })) }, 400)
    await chamar('PUT', '/metas', { ...metas, refeicoes: [...metas.refeicoes, { nome: 'cafe', horario: '10:00' }] }, 400)
    assert.equal((await chamar('GET', '/metas?data=' + dia)).limiteCarboDia, 101)
  })
  await t.test('meta de perda por vigência, edição e remoção', async () => {
    const metaPerda = { inicio: dia, semanas: 12, quilos: 3.5 }
    const plano = { ...metas, metaPerda }
    assert.equal((await chamar('GET', '/metas?data=' + dia)).metaPerda, null)
    assert.deepEqual((await chamar('PUT', '/metas', plano)).metaPerda, metaPerda)
    assert.deepEqual((await chamar('GET', '/dia?data=' + dia)).planoAlimentar.metaPerda, metaPerda)
    assert.equal((await chamar('GET', '/metas?data=2025-01-01')).metaPerda, null)
    for (const campos of [{ quilos: -1 }, { quilos: 0 }, { quilos: 1.23 }, { semanas: 0 },
      { semanas: 105 }, { semanas: 2 }, { inicio: '2025-01-03' }]) {
      await chamar('PUT', '/metas', { ...plano, metaPerda: { ...metaPerda, ...campos } }, 400)
    }
    assert.deepEqual((await chamar('GET', '/metas?data=' + dia)).metaPerda, metaPerda)
    const porData = { inicio: dia, fim: '2025-02-03', quilos: 3.5 }
    await chamar('PUT', '/metas', { ...metas, metaPerda: porData })
    assert.deepEqual((await chamar('GET', '/metas?data=' + dia)).metaPerda, porData)
    for (const campos of [{ fim: dia }, { fim: '2025-01-08' }, { fim: '2027-01-01' },
      { fim: '2025-01-29' }, { semanas: 5 }, { fim: null }]) {
      await chamar('PUT', '/metas', { ...metas, metaPerda: { ...porData, ...campos } }, 400)
    }
    assert.deepEqual((await chamar('GET', '/dia?data=' + dia)).planoAlimentar.metaPerda, porData)
    await chamar('PUT', '/metas', { ...metas, metaPerda: null })
    assert.equal((await chamar('GET', '/metas?data=' + dia)).metaPerda, null)
  })
  await t.test('porções, nutrientes, histórico, relatório após edição e exclusão', async () => {
    const [arroz] = await chamar('GET', '/alimentos?busca=arroz%20branco')
    const refeicao = { dataHora: dia + 'T09:00', refeicao: 'Café', itens: [{ alimentoId: arroz.id, quantidadeG: 100 }] }
    const { registro } = await chamar('POST', '/refeicoes', refeicao)
    assert.equal(registro.totalCarbo, arroz.carboPor100g)
    assert.equal(arroz.caloriasPor100g, 124.2)
    assert.equal(registro.totalCalorias, 124.2)
    assert.equal(arroz.fibraPor100g, 1.6)
    assert.equal(registro.totalFibra, 1.6)
    assert.equal(registro.itens[0].fibra, 1.6)
    assert.equal(registro.itens[0].calorias, 124.2)
    const painel = await chamar('GET', '/dia?data=' + dia)
    assert.equal(painel.caloriasConsumidas, 124.2)
    assert.equal(painel.fibraConsumida, 1.6)
    assert.equal(painel.fibraIncompleta, false)
    assert.equal(painel.refeicoes[0].fibraConsumida, 1.6)
    assert.equal(painel.refeicoes[0].caloriasConsumidas, 124.2)
    assert.match(painel.avisoOrientacao, /nutricionista ou médico/)
    assert.ok(painel.refeicoes[1].exemplos.length > 0)
    for (const r of painel.refeicoes) assert.ok(r.exemplos.every(e => e.carbo <= r.carboRestante))
    const periodo = '?dias=2&ate=' + dia
    const relatorio = await chamar('GET', '/relatorio' + periodo)
    assert.deepEqual(relatorio.dias, await chamar('GET', '/historico' + periodo))
    assert.deepEqual(relatorio.dias.map(d => d.fibraMeta), [null, 28])
    assert.deepEqual(relatorio.dias.map(d => d.fibraConsumida), [0, 1.6])
    assert.deepEqual(relatorio.dias.map(d => d.carboLimite), [90, 101])
    assert.doesNotMatch(JSON.stringify([relatorio, painel]), /glicemia|lembrete|prescricao|medicoes|jejum/i)
    await chamar('PUT', '/refeicoes/' + registro.id, { ...refeicao, refeicao: 'Jantar', dataHora: dia + 'T19:00' })
    assert.equal((await chamar('GET', '/refeicoes/' + registro.id)).refeicao, 'Jantar')
    await chamar('DELETE', '/refeicoes/' + registro.id)
    await chamar('GET', '/refeicoes/' + registro.id, undefined, 404)
  })
  await t.test('documento, confirmação por envio, consentimento, cota de IA e revisão antes de salvar', async () => {
    const rota = '/ia/plano-alimentar'
    const jpeg = Buffer.from([255, 216, 255, 218, 0, 2, 255, 217]).toString('base64')
    const pdf = { paginasBase64: [jpeg, jpeg], confirmaEnvio: true }
    await chamar('PUT', '/conta/consentimento-ia', { consentir: true }, 400)
    await chamar('POST', rota, pdf, 403)
    await chamar('PUT', '/conta/consentimento-ia', { consentir: true, provedorIA: 'Groq' })
    await chamar('POST', rota, { ...pdf, confirmaEnvio: false }, 400)
    await chamar('POST', rota, { ...pdf, paginasBase64: ['invalido'] }, 400)
    await chamar('POST', rota, { ...pdf, paginasBase64: Array(4).fill(jpeg) }, 400)
    await chamar('POST', rota, { ...pdf, paginasBase64: [Buffer.from('%PDF-1.4').toString('base64')] }, 400)
    assert.equal(pedidos.length, 0)
    const resultado = await chamar('POST', rota, pdf)
    assert.equal(resultado.leitura.metaCaloriasDia, 2200)
    assert.equal(resultado.leitura.metaGorduraDia, 70)
    assert.equal(resultado.leitura.metaFibraDia, 34)
    assert.equal(resultado.usosRestantes, 1)
    assert.ok(!('jejumMaxMin' in resultado.leitura))
    assert.equal(resultado.leitura.refeicoes[0].horario, null)
    assert.equal((await chamar('GET', '/metas?data=' + dia)).limiteCarboDia, 101)
    assert.doesNotMatch(JSON.stringify(pedidos[0]), /glicemia|insulina|diabetes|lembretes|jejum/i)
    assert.ok(pedidos[0].response_format.json_schema.schema.properties.refeicoes)
    const partes = pedidos[0].messages[1].content
    assert.equal(partes.length, 3)
    assert.ok(partes.slice(1).every(p => p.image_url.url === 'data:image/jpeg;base64,' + jpeg))
    await chamar('POST', rota, { ...pdf, paginasBase64: [jpeg] })
    await chamar('POST', rota, pdf, 429)
    assert.equal(pedidos.length, 2)
    await chamar('PUT', '/conta/consentimento-ia', { consentir: false })
    await chamar('POST', rota, pdf, 403)
  })
  await t.test('IA por texto, identificação na base e proposta de alimento', async () => {
    const original = cookie
    cookie = ''
    try {
      await chamar('POST', '/conta/cadastro', { ...conta, email: 'texto@example.org' })
      const texto = { descricao: '100 g de arroz' }
      await chamar('POST', '/ia/sugestoes/texto', texto, 403)
      await chamar('PUT', '/conta/consentimento-ia', { consentir: true, provedorIA: 'Groq' })
      const falha = await chamar('POST', '/ia/sugestoes/texto', { descricao: 'simular limite' }, 503)
      assert.doesNotMatch(JSON.stringify(falha), /detalhe privado/)
      assert.equal((await chamar('GET', '/conta')).ia.usosHoje, 0)
      const sugestao = await chamar('POST', '/ia/sugestoes/texto', texto)
      assert.equal(sugestao.itens[0].alimento.nome, 'Arroz branco cozido')
      assert.equal(sugestao.itens[0].quantidadeG, 100)
      assert.equal(sugestao.itens[0].proposta, null)
      assert.equal(sugestao.usosRestantes, 1)
      const esquema = pedidos.at(-1).response_format.json_schema.schema.properties.itens.items
      assert.ok(['nomeNovo', 'carboPor100g', 'porcaoDescricao'].every(c => esquema.required.includes(c)))
      assert.equal(pedidos.at(-1).max_completion_tokens, 2048)
      // Fora do catálogo: a IA estima um alimento novo, que só é criado ao gravar.
      const [, coxinha, soltinho, misterio] = sugestao.itens
      assert.equal(coxinha.alimento, null)
      assert.equal(coxinha.quantidadeG, 0)
      assert.deepEqual(
        [coxinha.proposta.nome, coxinha.proposta.origem, coxinha.proposta.carboPor100g, coxinha.proposta.gorduraPor100g, coxinha.proposta.porcaoPadraoG],
        ['Coxinha de frango', 'IA', 32.6, 13.4, 80])
      assert.equal((await chamar('GET', '/alimentos?busca=coxinha')).length, 0)
      // Nome igual ao de um alimento existente: usa o existente.
      assert.equal(soltinho.alimento.nome, 'Arroz branco cozido')
      assert.equal(soltinho.proposta, null)
      // Valores impossíveis (soma acima de 100 g) não viram proposta.
      assert.equal(misterio.alimento, null)
      assert.equal(misterio.proposta, null)
      await chamar('DELETE', '/ia/sugestoes/' + sugestao.id)
      const alimento = await chamar('POST', '/ia/alimentos/texto', { descricao: 'Teste' })
      assert.equal(alimento.proposta.caloriasPor100g, 83)
      assert.equal(alimento.usosRestantes, 0)
      await chamar('POST', '/ia/alimentos/texto', texto, 429)
      assert.equal(pedidos.length, 4)
      const foto = { imagemBase64: Buffer.from([255, 216, 255, 218, 0, 2, 255, 217]).toString('base64') }
      await chamar('POST', '/ia/sugestoes/foto', foto, 403)
      await chamar('POST', '/assinatura/assinar')
      const primeira = await chamar('POST', '/ia/sugestoes/foto', foto)
      assert.equal(primeira.itens[0].quantidadeG, 100)
      // Uma descrição nova acrescenta à sugestão pendente, que passa a ser uma só com todos os itens.
      const segunda = await chamar('POST', '/ia/sugestoes/texto', { descricao: 'e uma coxinha', acrescentar: primeira.id })
      assert.equal(segunda.itens.length, 4)
      assert.notEqual(segunda.id, primeira.id)
      const novo = await chamar('POST', '/alimentos', segunda.itens[1].proposta)
      assert.equal(novo.origem, 'IA')
      const refeicaoIA = (sugestaoId, quantidadeG) => ({
        dataHora: '2025-01-02T16:00', refeicao: 'Lanche', sugestaoId, itens: [
          { alimentoId: primeira.itens[0].alimento.id, quantidadeG: 100, daSugestao: true },
          { alimentoId: novo.id, quantidadeG, daSugestao: true },
        ],
      })
      await chamar('POST', '/refeicoes', refeicaoIA(primeira.id, 80), 400)
      const gravada = await chamar('POST', '/refeicoes', refeicaoIA(segunda.id, 80))
      assert.equal(gravada.registro.itens[1].carbo, 26.1)
      // A sugestão confirmada continua no banco: Lucas decidiu que os registros de IA não são apagados.
      const guardadas = (await chamar('GET', '/conta/exportar')).sugestoesIA
      assert.deepEqual(guardadas.map(s => [s.id, s.confirmada]), [[segunda.id, true]])
      await chamar('POST', '/refeicoes', refeicaoIA(segunda.id, 80), 400)
      assert.equal((await chamar('POST', '/ia/alimentos/foto', foto)).proposta.nome, 'Teste')
      assert.equal(pedidos.length, 7)
    } finally {
      cookie = original
    }
  })
  await t.test('chat da refeição e do alimento, isolamento, cota e confirmação', async () => {
    const original = cookie
    cookie = ''
    try {
      await chamar('POST', '/conta/cadastro', { ...conta, email: 'chat@example.org', consentimentoIA: true, provedorIA: 'Groq' })
      const foto = { imagemBase64: Buffer.from([255, 216, 255, 218, 0, 2, 255, 217]).toString('base64'), descricao: 'prato de teste' }
      const inicial = await chamar('POST', '/ia/sugestoes/texto', { descricao: 'lanche' })
      const rota = '/ia/sugestoes/' + inicial.id + '/responder'
      const enviar = (descricao, quantidade, status = 200, dados = {}) =>
        chamar('POST', rota, { descricao, inicio: 0, quantidade, ...dados }, status)
      const propria = cookie
      cookie = original
      await enviar('só 70 g', 4, 409)
      cookie = propria
      await enviar('só 70 g', 4, 403, foto)
      await enviar('inválida', 4, 503)
      await enviar('x'.repeat(601), 4, 400)
      const peso = await enviar('só 70 g', 4)
      assert.equal(peso.usosRestantes, 0)
      assert.equal(peso.itens[1].quantidadeG, 70)
      assert.equal(peso.itens[1].posicaoAnterior, 2)
      await enviar('mais arroz', 4, 429)
      await chamar('POST', '/assinatura/assinar')
      const primeira = await chamar('POST', '/ia/sugestoes/foto', foto)
      assert.match(pedidos.at(-1).messages[1].content[0].text, /prato de teste/)
      assert.equal(pedidos.at(-1).messages[1].content.length, 2)
      const responder = (descricao, quantidade, status = 200) =>
        chamar('POST', '/ia/sugestoes/' + primeira.id + '/responder', { descricao, inicio: 0, quantidade }, status)
      const corrigida = await responder('era arroz, tire o mistério', 4)
      const partes = pedidos.at(-1).messages[1].content
      assert.equal(partes.length, 1)
      assert.equal(JSON.parse(partes[0].text).atuais[1].nome, 'Coxinha de frango')
      assert.doesNotMatch(partes[0].text, /prato de teste/)
      assert.deepEqual(corrigida.itens.map(i => i.posicaoAnterior), [1, null, 3])
      assert.equal(corrigida.itens[1].novo.alimento.nome, 'Arroz branco cozido')
      await responder('só 70 g', 3)
      const final = await responder('mais arroz', 3)
      assert.equal(JSON.parse(pedidos.at(-1).messages[1].content[0].text).atuais[1].quantidadeG, 70)
      assert.deepEqual(final.itens.map(i => i.quantidadeG), [100, 70, 80, 90])
      const exportar = () => chamar('GET', '/conta/exportar')
      const pendente = await exportar()
      assert.equal(pendente.refeicoes.length, 0)
      assert.doesNotMatch(JSON.stringify(pendente.sugestoesIA), /coxinha|mistério|prato de teste|mais arroz/i)
      const lote = await chamar('POST', '/ia/sugestoes/texto', { descricao: 'outro lanche', acrescentar: primeira.id })
      const novaRota = '/ia/sugestoes/' + lote.id + '/responder'
      const semMudanca = await chamar('POST', novaRota, { inicio: 4, quantidade: 4, descricao: 'sem mudança' })
      assert.equal(semMudanca.alterada, false)
      assert.equal(semMudanca.itens.length, 4)
      const extra = await chamar('POST', novaRota, { inicio: 4, quantidade: 4, ...foto, descricao: 'mais arroz' })
      const contexto = pedidos.at(-1).messages[1].content
      assert.equal(contexto.length, 2)
      assert.equal(JSON.parse(contexto[0].text).atuais.length, 4)
      assert.equal(extra.itens.length, 5)
      await chamar('POST', novaRota, { inicio: 4, quantidade: 4, descricao: 'mais arroz' }, 409)
      await chamar('DELETE', '/ia/sugestoes/' + lote.id + '?manter=4')
      const gravada = await chamar('POST', '/refeicoes', {
        dataHora: dia + 'T12:00', refeicao: 'Almoço', sugestaoId: lote.id,
        itens: final.itens.map(i => ({ alimentoId: primeira.itens[0].alimento.id, quantidadeG: i.quantidadeG, daSugestao: true })),
      })
      assert.equal(gravada.registro.itens.length, 4)
      await chamar('POST', '/ia/sugestoes/' + lote.id + '/responder', { descricao: 'mais arroz', inicio: 0, quantidade: 4 }, 409)
      const [salva] = (await exportar()).sugestoesIA
      assert.ok(salva.confirmada)
      assert.equal(salva.itens.length, 4)
      assert.deepEqual(salva.itens.map(i => i.QuantidadeG), [100, 70, 80, 90])
      const { proposta } = await chamar('POST', '/ia/alimentos/foto', foto)
      await chamar('POST', '/ia/alimentos/texto', { descricao: 'é integral', anterior: proposta })
      assert.match(pedidos.at(-1).messages[1].content[0].text, /Teste/)
      assert.equal((await chamar('GET', '/alimentos?busca=Teste')).length, 0)
      const ultima = await chamar('POST', '/ia/sugestoes/texto', { descricao: 'lanche' })
      await chamar('PUT', '/conta/consentimento-ia', { consentir: false })
      await chamar('POST', '/ia/sugestoes/' + ultima.id + '/responder', { inicio: 0, quantidade: 4, descricao: 'mais arroz' }, 409)
      await chamar('POST', '/ia/alimentos/texto', { descricao: 'é integral', anterior: proposta }, 403)
      assert.deepEqual((await exportar()).sugestoesIA.map(s => s.id), [lote.id])
    } finally {
      cookie = original
    }
  })
  await t.test('treinos, ajuste configurável, troca de dia e isolamento de contas', async () => {
    const hoje = '2025-01-03'
    const amanha = '2025-01-04'
    const plano = { ...metas, hoje, metaCaloriasDia: 2000, limiteCarboDia: null }
    const painel = (data = hoje) => chamar('GET', '/dia?data=' + data)
    const entrada = { atividade: 'Musculação', intensidade: 'Intensa', minutos: 60, pesoKg: 60, dataHora: hoje + 'T12:00' }
    await chamar('PUT', '/metas', { ...plano, percentualTreino: 101 }, 400)
    await chamar('PUT', '/metas', plano)
    const tabela = await chamar('GET', '/treinos/atividades')
    assert.equal(tabela.Musculação.Intensa, 6)
    assert.deepEqual(tabela['Bike indoor (spinning)'], { Leve: 5, Moderada: 6.8, Intensa: 9 })
    await chamar('POST', '/treinos', { ...entrada, minutos: 0 }, 400)
    await chamar('POST', '/treinos', { ...entrada, pesoKg: null }, 400)
    const t = await chamar('POST', '/treinos', entrada)
    assert.equal(t.caloriasAtivas, 300)
    assert.equal((await painel()).metaFinal, 2000)
    for (const percentualTreino of [0, 100, 50]) {
      await chamar('PUT', '/metas', { ...plano, percentualTreino })
      const p = await painel()
      assert.equal(p.metaFinal, 2000 + 3 * percentualTreino)
      assert.equal(p.fibraMeta, 28)
      assert.equal(p.gorduraMeta, 65)
      assert.equal(p.ajusteTreino, 3 * percentualTreino)
      assert.equal(p.proteinaMeta, 60)
    }
    const manual = { ...entrada, atividade: 'Dança', pesoKg: null, caloriasInformadas: 150 }
    const segundo = await chamar('POST', '/treinos', manual)
    assert.equal((await painel()).metaFinal, 2225)
    await chamar('PUT', '/treinos/' + t.id, { ...entrada, minutos: 30, dataHora: amanha + 'T15:00' })
    assert.equal((await painel()).metaFinal, 2075)
    assert.equal((await painel(amanha)).metaFinal, 2075)
    await chamar('PUT', '/metas', { ...plano, hoje: amanha, percentualTreino: 100 })
    const relatorio = await chamar('GET', '/relatorio?dias=2&ate=' + amanha)
    assert.deepEqual(relatorio.dias.map(d => d.metaFinal), [2075, 2150])
    const original = cookie
    cookie = ''
    await chamar('DELETE', '/treinos/' + t.id, undefined, 401)
    await chamar('POST', '/conta/cadastro', { ...conta, email: 'outra@example.org' })
    assert.deepEqual((await painel(amanha)).treinos, [])
    await chamar('PUT', '/treinos/' + t.id, entrada, 404)
    await chamar('DELETE', '/treinos/' + t.id, undefined, 404)
    cookie = original
    await chamar('DELETE', '/treinos/' + segundo.id, undefined, 204)
    assert.equal((await painel()).metaFinal, 2000)
    assert.equal((await painel(amanha)).treinos.length, 1)
  })
  await t.test('fichas, retomada de séries, acesso por conta e conclusão única', async () => {
    const ler = () => chamar('GET', '/fichas')
    const catalogo = (await ler()).exercicios
    assert.equal(new Set(catalogo.map(e => e.codigo)).size, 304)
    const vercel = JSON.parse(await readFile(new URL('../frontend/vercel.json', import.meta.url), 'utf8'))
    const cabecalhos = (await fetch(api.url + '/saude')).headers
    for (const { key, value } of vercel.headers[0].headers) {
      // O servidor de teste roda em HTTP local, sem HSTS.
      if (key !== 'Strict-Transport-Security') assert.equal(cabecalhos.get(key), value, key)
    }
    assert.match(cabecalhos.get('Content-Security-Policy'), /frame-src https:\/\/www\.youtube-nocookie\.com\/embed\/;/)
    assert.match(cabecalhos.get('Permissions-Policy'), /^camera=\(self\), microphone=\(\), geolocation=\(\),/)
    assert.equal(catalogo.filter(e => e.video).length, 273)
    assert.ok(catalogo.every(e => e.video === null || /^[a-zA-Z0-9_-]{11}$/.test(e.video)))
    for (const ex of catalogo) {
      assert.match(ex.codigo, /^[a-z0-9-]+$/)
      assert.ok(ex.nome && ex.grupo && ex.equipamento && ex.busca)
      const arquivos = await Promise.all(['inicio', 'fim'].map(async pose => {
        const webp = await readFile(new URL('../frontend/public/exercicios/' + ex.codigo + '-' + pose + '.webp', import.meta.url))
        assert.equal(webp.toString('ascii', 8, 12), 'WEBP')
        return webp
      }))
      assert.ok(!arquivos[0].equals(arquivos[1]), ex.codigo)
    }
    const legPress = { codigo: 'leg-press-45', series: 1, repeticoes: 12 }
    const nova = await chamar('POST', '/fichas', { nome: 'Com máquina', exercicios: [legPress] })
    assert.equal(nova.plano.exercicios[0].codigo, legPress.codigo)
    await chamar('DELETE', '/fichas/' + nova.id, undefined, 204)
    const movimento = { codigo: 'supino', series: 3, repeticoes: 10, cargaKg: 12 }
    const plano = { nome: 'Treino A', exercicios: [movimento] }
    for (const invalido of [{ series: 0 }, { repeticoes: 0 }, { cargaKg: -1 }, { codigo: 'desconhecido' }])
      await chamar('POST', '/fichas', { ...plano, exercicios: [{ ...movimento, ...invalido }] }, 400)
    await chamar('POST', '/fichas', { ...plano, exercicios: [movimento, movimento] }, 400)
    const ficha = await chamar('POST', '/fichas', plano)
    const rota = '/fichas/' + ficha.id
    const iniciar = rota + '/iniciar'
    const sessao = await chamar('POST', iniciar)
    await chamar('POST', iniciar, undefined, 409)
    const progresso = '/fichas/sessao/' + sessao.id
    const serie = { codigo: 'supino', numero: 1, repeticoes: 9, cargaKg: 12.5 }
    const dados = { versao: 0, series: [serie] }
    const treino = { dataHora: '2025-01-05T09:30', atividade: 'Musculação', minutos: 35,
      intensidade: 'Moderada', caloriasInformadas: 180, sessaoId: sessao.id, versao: 0 }
    const diaFicha = () => chamar('GET', '/dia?data=2025-01-05')
    await chamar('POST', '/treinos', treino, 400)
    await chamar('PUT', progresso, { versao: 0, series: [serie, serie] }, 400)
    await chamar('PUT', progresso, dados)
    await chamar('PUT', progresso, dados, 409)
    await chamar('DELETE', progresso + '?versao=0', undefined, 409)
    await chamar('PUT', rota, { ...plano, nome: 'Renomeado' })
    await api.encerrar()
    api = await iniciarApi(pasta, provedor)
    const retomada = await ler()
    assert.match(retomada.sessao.inicioUtc, /Z$/)
    assert.equal(retomada.sessao.inicioUtc, sessao.inicioUtc)
    assert.deepEqual(retomada.sessao.series, [serie])
    assert.equal(retomada.sessao.plano.nome, 'Treino A')
    assert.equal(retomada.fichas[0].plano.nome, 'Renomeado')
    assert.equal((await diaFicha()).metaFinal, 2000)
    const original = cookie
    cookie = ''
    await chamar('GET', '/fichas', undefined, 401)
    await chamar('POST', '/conta/cadastro', { ...conta, email: 'fichas@example.org' })
    assert.equal((await ler()).sessao, null)
    assert.deepEqual((await ler()).fichas, [])
    await chamar('PUT', rota, plano, 404)
    await chamar('DELETE', rota, undefined, 404)
    await chamar('POST', iniciar, undefined, 404)
    await chamar('PUT', progresso, dados, 404)
    cookie = original
    const respostas = await Promise.all([1, 2].map(() => fetch(api.url + '/api/treinos', {
      method: 'POST', headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify({ ...treino, versao: 1 }),
    })))
    assert.deepEqual(respostas.map(r => r.status).sort(), [200, 409])
    assert.equal((await ler()).sessao, null)
    const segunda = await chamar('POST', iniciar)
    await chamar('DELETE', '/fichas/sessao/' + segunda.id + '?versao=0', undefined, 204)
    await chamar('DELETE', rota, undefined, 204)
    assert.equal((await ler()).fichas.length, 0)
    const final = await diaFicha()
    assert.equal(final.treinos.length, 1)
    assert.equal(final.metaFinal, 2180)
    assert.deepEqual(final.treinos[0].execucao, { nome: 'Treino A', series: [serie] })
  })
  await t.test('persistência de cookie, metas e cota após reinício, saída e novo login', async () => {
    await api.encerrar()
    api = await iniciarApi(pasta, provedor)
    assert.equal((await chamar('GET', '/dia?data=2025-01-04')).metaFinal, 2150)
    const usuario = await chamar('GET', '/conta')
    assert.equal(usuario.temPlanoAlimentar, true)
    assert.equal(usuario.ia.usosHoje, 2)
    assert.equal(usuario.ia.consentida, false)
    await chamar('POST', '/conta/sair')
    await chamar('GET', '/conta', undefined, 401)
    await chamar('POST', '/conta/entrar', { email: conta.email, senha: conta.senha })
    assert.equal((await chamar('GET', '/conta')).email, conta.email)
    for (const rota of ['/lembretes', '/prescricao', '/jejum']) await chamar('GET', rota, undefined, 404)
    for (const rota of ['/glicemias', '/ia/prescricao']) await chamar('POST', rota, {}, 404)
    await chamar('POST', '/conta/excluir', { senha: conta.senha })
    await chamar('GET', '/conta', undefined, 401)
  })
})
