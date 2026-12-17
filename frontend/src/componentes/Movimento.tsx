import type { ReactNode } from 'react'

// Pictogramas do TatuFit. Cada pose tem coordenadas próprias para as articulações e o equipamento.
type Ponto = [number, number]
type Membro = [Ponto, Ponto, Ponto]
type Pose = {
  cabeca: Ponto
  ombro: Ponto
  quadril: Ponto
  braco: Membro
  perna: Membro
  outroBraco?: Membro
  outraPerna?: Membro
  pesos?: Ponto[]
  suporte?: ReactNode
  frente?: boolean
}

function Banco({ x, y, largura }: { x: number; y: number; largura: number }) {
  return <g stroke="#7487ad" strokeWidth="5" strokeLinecap="round">
    <path d={`M${x+5} ${y}V102 M${x+largura-5} ${y}V102`} />
    <path stroke="#263e69" strokeWidth="8" d={`M${x} ${y}h${largura}`} />
  </g>
}

function pose(codigo: string, segunda: boolean): Pose {
  const p = (inicio: Ponto, fim: Ponto): Ponto => segunda ? fim : inicio
  const emPe: Pose = {
    cabeca: [73,17], ombro: [71,31], quadril: [70,63],
    braco: [[71,31],[70,48],[71,65]], perna: [[70,63],[70,83],[70,101]],
  }
  switch (codigo) {
    case 'agachamento':
    case 'avanco': {
      const avanco = codigo === 'avanco'
      const o = p([71,31], avanco ? [71,47] : [67,49])
      const q = p([70,63], avanco ? [65,78] : [49,78])
      return { ...emPe, ombro: o, quadril: q, cabeca: [o[0]+4,o[1]-14],
        braco: [o, [o[0]+17,o[1]+2], [o[0]+34,o[1]-1]],
        perna: [q, p([71,82],avanco ? [89,78] : [79,76]),p([70,101],avanco ? [91,101] : [70,101])],
        outraPerna: avanco ? [q,p([61,82],[48,96]),p([54,101],[28,100])] : undefined }
    }
    case 'panturrilha':
      return { ...emPe, cabeca:p([73,20],[73,13]), ombro:p([71,34],[71,27]), quadril:p([70,66],[70,59]),
        braco:[p([71,34],[71,27]),p([60,50],[60,43]),p([72,57],[72,50])],
        perna:[p([70,66],[70,59]),p([70,84],[70,77]),p([70,101],[70,94])] }
    case 'sumo': {
      const q = p([70,59],[70,77])
      const o = p([70,28],[70,46])
      const mao = p([70,63],[70,81])
      return { cabeca: [70,o[1]-14], ombro:o, quadril:q, frente:true, pesos:[mao],
        braco:[[62,o[1]],[62,o[1]+18],mao], outroBraco:[[78,o[1]],[78,o[1]+18],mao],
        perna:[q,p([51,79],[41,75]),[40,101]], outraPerna:[q,p([89,79],[99,75]),[100,101]] }
    }
    case 'supino': {
      const mao = p([47,50],[48,23])
      return { cabeca:[31,56], ombro:[48,58], quadril:[81,59],
        braco:[[48,58],p([50,68],[48,40]),mao], pesos:[mao],
        perna:[[81,59],[104,68],[104,101]], suporte:<Banco x={23} y={69} largura={66} /> }
    }
    case 'remada': {
      const mao = p([84,85],[77,63])
      return { cabeca:[106,47], ombro:[89,50], quadril:[53,55],
        braco:[[89,50],p([86,67],[73,42]),mao], outroBraco:[[93,50],[99,65],[106,80]], pesos:[mao],
        perna:[[53,55],[48,76],[32,101]], outraPerna:[[53,55],[63,79],[42,79]],
        suporte:<Banco x={43} y={86} largura={70} /> }
    }
    case 'ponte': {
      const q=p([69,93],[70,71])
      return { cabeca:[19,93], ombro:[35,94], quadril:q, braco:[[35,94],[51,100],[68,100]],
        perna:[q,p([87,70],[94,60]),[108,101]] }
    }
    case 'bicicleta':
      return { cabeca:p([28,69],[23,65]), ombro:[39,81], quadril:[69,96],
        braco:[[39,81],p([53,70],[47,62]),[24,65]],
        perna:[[69,96],p([93,77],[57,66]),p([119,62],[83,55])],
        outraPerna:[[69,96],p([57,66],[93,77]),p([83,55],[119,62])] }
    case 'flexao': {
      const o=p([96,55],[97,87])
      const q=p([61,73],[60,92])
      return { cabeca:[o[0]+15,o[1]-4], ombro:o, quadril:q,
        braco:[o,p([96,78],[81,79]),[97,101]], perna:[q,p([37,85],[37,96]),[14,101]] }
    }
    case 'corda': {
      const mao=p([98,48],[85,69])
      return { ...emPe, braco:[[71,31],[82,48],mao],
        suporte:<g fill="none" stroke="#758bae" strokeWidth="4">
          <path d="M124 102V9H109" /><circle cx="109" cy="10" r="5" />
          <path strokeWidth="2" d={`M109 10L${mao.join(' ')}`} />
          <path stroke="#132746" d={`M${mao[0]-3} ${mao[1]+5}l6 -11`} />
        </g> }
    }
    case 'extensora':
      return { ...emPe, cabeca:[53,18], ombro:[51,32], quadril:[57,65],
        braco:[[51,32],[53,50],[64,65]], perna:[[57,65],[84,66],p([84,99],[116,65])],
        suporte:<><Banco x={46} y={74} largura={36} /><path stroke="#758bae" strokeWidth="5" d="M41 32L46 73" />
          <circle fill="#365d9f" cx={segunda?112:88} cy={segunda?72:93} r="7" /></> }
    case 'martelo':
    case 'rosca': {
      const mao=p([78,64],[84,30])
      return { ...emPe, braco:[[71,31],[75,48],mao], pesos:[mao],
        outraPerna:[[70,63],[62,82],[56,101]] }
    }
    default: {
      const polia=codigo==='puxada'
      const sentado=codigo!=='lateral'
      const altura=sentado ? 42 : 31
      const mao: Ponto = polia ? p([36,10],[35,49]) : sentado ? p([38,29],[52,7]) : p([49,66],[21,31])
      const cotovelo: Ponto = polia ? p([46,26],[40,65]) : sentado ? p([38,47],[48,25]) : p([54,48],[41,33])
      const espelho = ([x,y]: Ponto): Ponto => [140-x,y]
      return { frente:true, cabeca:[70,altura-14], ombro:[70,altura], quadril:[70,sentado?70:62],
        braco:[[60,altura],cotovelo,mao], outroBraco:[[80,altura],espelho(cotovelo),espelho(mao)],
        perna:[[70,sentado?70:62],sentado?[54,76]:[61,82],[55,101]],
        outraPerna:[[70,sentado?70:62],sentado?[86,76]:[79,82],[85,101]],
        pesos:polia?[]:[mao,espelho(mao)], suporte:<>
          {sentado && <Banco x={49} y={81} largura={42} />}
          {polia && <path fill="none" stroke="#445f8e" strokeWidth="4" d={`M70 0V${mao[1]-4} M28 ${mao[1]+1}l12 -5h60l12 5`} />}
        </> }
    }
  }
}

export function Movimento({ codigo, segunda = true }: { codigo: string; segunda?: boolean }) {
  const a = pose(codigo, segunda)
  const linha = (pontos: Ponto[], largura: number, cor: string) =>
    <polyline points={pontos.map(p => p.join(',')).join(' ')} strokeWidth={largura} stroke={cor} />
  function perna([q,j,p]: Membro, fundo: boolean) {
    const direita = a.frente && p[0]<70 ? -1 : 1
    return <>
      {linha([q,j,p],9,fundo?'#6e81a4':'#19345f')}
      {linha([q,j],13,fundo?'#637ca6':'#244276')}
      {linha([p,[p[0]+8*direita, codigo==='panturrilha'?102:p[1]+1]],6,'#2862e4')}
    </>
  }
  function braco(m: Membro, fundo: boolean) {
    return <>
      {linha(m,7,fundo?'#ba7356':'#eb9a6a')}
      {linha([m[0],m[1]],9,fundo?'#cf7759':'#e98958')}
    </>
  }
  return (
    <svg className="movimento" viewBox="0 0 140 112" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="70" cy="105" rx="60" ry="3" fill="#b8c9ee" />
      {a.suporte}
      {a.outraPerna && perna(a.outraPerna,true)}
      {a.outroBraco && braco(a.outroBraco,true)}
      {linha([a.ombro,a.cabeca],8,'#cc7455')}
      {linha([a.ombro,a.quadril],a.frente?22:17,'#2455c8')}
      {linha([a.ombro,a.quadril],a.frente?16:11,'#477afa')}
      {perna(a.perna,false)}
      {braco(a.braco,false)}
      <circle cx={a.cabeca[0]} cy={a.cabeca[1]} r="9" fill="#ee9d71"/>
      <path d={`M${a.cabeca[0]-9} ${a.cabeca[1]+2}q-3 -14 12 -12q8 0 7 7l-12 -1l-4 8Z`} fill="#152b50"/>
      {a.pesos?.map(([x,y],i)=><g key={i} transform={`translate(${x} ${y}) rotate(${codigo==='martelo'?90:0})`} stroke="#132848">
        <path d="M-8 0H8" strokeWidth="3"/><path d="M-7 -4V4 M7 -4V4" strokeWidth="5"/>
      </g>)}
    </svg>
  )
}
