import { Link } from 'react-router-dom'
import { useConta } from '../conta'

// Ao mudar finalidades, serviços, transferência ou direitos,
// suba versaoTermos em api.ts e Termos.Versao em EndpointsConta.cs: as contas aceitam a versão nova ao entrar.
const contato = 'lulima19701@hotmail.com'

export function Privacidade() {
  const { conta } = useConta()

  return (
    <article className="cartao politica">
      <p>
        <Link to={conta ? '/conta' : '/entrar'}>{conta ? 'Voltar para a conta' : 'Voltar para a entrada'}</Link>
      </p>
      <h1>Política de privacidade</h1>
      <p className="texto-apoio">Versão 2, de 19 de dezembro de 2026.</p>

      <h2>Quem cuida dos seus dados</h2>
      <p>
        O TatuFit é um projeto acadêmico desenvolvido por Lucas Lima, responsável pelos dados pessoais tratados aqui
        (controlador, na Lei Geral de Proteção de Dados, LGPD). Para pedidos e dúvidas sobre os seus dados, escreva para{' '}
        <a href={'mailto:' + contato}>{contato}</a>. A resposta sai em até 15 dias.
      </p>

      <h2>Quais dados usamos e para quê</h2>
      <ul>
        <li>
          <strong>Conta:</strong> nome, e-mail e senha, para você entrar. A senha é guardada só como um resumo
          criptográfico que não pode ser revertido.
        </li>
        <li>
          <strong>Dados de saúde:</strong> metas de calorias e nutrientes, meta de perda de peso, refeições, horários,
          treinos, fichas e o peso informado nos treinos. Servem para montar a dieta, o painel, o histórico e o relatório
          e para ajustar a meta do dia pelos treinos.
        </li>
        <li>
          <strong>Alimentos que você cadastra</strong>, para registrar as refeições.
        </li>
        <li>
          <strong>Inteligência artificial, se você autorizar:</strong> a descrição, a foto ou as páginas do plano
          alimentar que você enviar e o catálogo de alimentos, para sugerir os itens. Fotos e textos não são guardados.
          Ficam guardados os itens sugeridos, para você conferir, e um contador diário de usos.
        </li>
        <li>
          <strong>Quiz de metas:</strong> idade, altura, peso e respostas ficam só no seu navegador. Só as metas que você
          confirma são gravadas.
        </li>
        <li>
          <strong>Registros do consentimento:</strong> as datas em que você consentiu, declarou ter 18 anos ou mais e
          aceitou esta política, para comprovar o consentimento.
        </li>
        <li>
          <strong>Segurança:</strong> as tentativas de entrar com cada e-mail ficam na memória do servidor por até 15
          minutos, para barrar quem tenta adivinhar senhas.
        </li>
      </ul>
      <p>
        Ao tocar em <strong>Câmera</strong>, você pode tirar uma foto em vez de escolher um arquivo da galeria.
        A prévia da câmera fica no aparelho. O TatuFit não solicita acesso ao microfone. Nos chats e na leitura do
        plano, só a imagem que você decidir enviar segue para análise. A leitura do código de barras é local.
      </p>
      <p>
        O TatuFit não vende dados, não os usa para publicidade e não usa ferramentas de análise de uso.
      </p>

      <h2>Bases legais</h2>
      <ul>
        <li>Dados de saúde: o seu consentimento específico e destacado, dado no cadastro (LGPD, art. 11, I).</li>
        <li>Conta e cota diária da IA: a prestação do serviço que você pediu (art. 7º, V).</li>
        <li>Envio à IA: um consentimento separado e opcional, que pode ser retirado na tela Conta.</li>
        <li>Proteção contra tentativas de senha: o interesse legítimo em manter as contas seguras (art. 7º, IX).</li>
      </ul>

      <h2>Com quem os dados são compartilhados</h2>
      <p>Estes serviços tratam os dados só para fazer o TatuFit funcionar:</p>
      <ul>
        <li>
          <strong>MongoDB Atlas</strong> (MongoDB, Inc., Estados Unidos) guarda o banco de dados em servidores da Amazon
          Web Services em São Paulo.
        </li>
        <li>
          <strong>Render</strong> (Render Services, Inc., Estados Unidos) executa o servidor do TatuFit fora do Brasil e
          recebe cada pedido feito no site.
        </li>
        <li>
          <strong>Vercel</strong> (Vercel Inc., Estados Unidos) entrega o site e repassa os pedidos ao servidor. Os dados
          passam por ela.
        </li>
        <li>
          <strong>GroqCloud</strong> (Groq, Inc., Estados Unidos), só se você autorizar a IA. Recebe o que você enviar
          para a IA e, para reconhecer refeições, o catálogo de alimentos. Ao responder no chat, você envia também
          a estimativa atual. O TatuFit não anexa seu nome nem seu e-mail à mensagem.
        </li>
        <li>
          <strong>Open Food Facts</strong> recebe só o número do código de barras lido, sem dado pessoal.
        </li>
      </ul>
      <h2>Vídeos de exercícios</h2>
      <p>
        Os vídeos são opcionais. Só ao escolher <strong>Ver vídeo</strong> você permite que o navegador carregue
        o player do YouTube (Google) no modo de privacidade avançada. O YouTube recebe o endereço IP, informações
        do navegador, o endereço de origem do TatuFit e o identificador do vídeo, que pode indicar o exercício.
        Esses dados podem ser tratados fora do Brasil. O TatuFit não envia seu nome, e-mail, ficha, séries ou cargas.
      </p>
      <p>
        Feche o player para interromper a reprodução. Você pode usar as ilustrações e registrar o treino sem
        carregar vídeos. Os links <strong>Buscar vídeo</strong> e <strong>Abrir no YouTube</strong> levam ao site
        do YouTube em outra aba. Consulte a{' '}
        <a href="https://policies.google.com/privacy?hl=pt-BR" target="_blank" rel="noopener noreferrer">
          política de privacidade do Google
        </a>.
      </p>

      <h2>Transferência para fora do Brasil</h2>
      <p>
        Render, Vercel e GroqCloud tratam dados fora do Brasil, principalmente nos Estados Unidos. Essa transferência se
        apoia no seu consentimento específico, dado no cadastro e, no caso da GroqCloud, na autorização da IA (LGPD,
        art. 33, VIII).
      </p>

      <h2>Por quanto tempo</h2>
      <p>
        Os dados ficam guardados enquanto a conta existir. Ao excluir a conta, todos são apagados na hora do banco do
        TatuFit. As sugestões da IA ainda não confirmadas são apagadas quando você retira a autorização da IA. O login
        expira após 60 minutos sem uso.
      </p>

      <h2>Seus direitos</h2>
      <ul>
        <li>
          <strong>Acesso e portabilidade:</strong> o botão "Baixar meus dados", na tela Conta, gera uma cópia completa
          em JSON, um formato que outros programas leem.
        </li>
        <li>
          <strong>Correção:</strong> metas, refeições, treinos e fichas são editáveis. Nome, e-mail e senha mudam na tela
          Conta.
        </li>
        <li>
          <strong>Eliminação e revogação:</strong> "Excluir conta e dados" apaga tudo na hora. A autorização da IA pode
          ser retirada a qualquer momento, e o registro manual continua.
        </li>
        <li>
          <strong>Consequência de não consentir:</strong> sem o consentimento dos dados de saúde, não é possível usar o
          TatuFit, porque ele depende desses dados.
        </li>
        <li>
          <strong>Outros pedidos</strong>, como informação, anonimização, bloqueio ou oposição: pelo e-mail{' '}
          <a href={'mailto:' + contato}>{contato}</a>.
        </li>
        <li>
          Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).
        </li>
      </ul>

      <h2>Idade mínima</h2>
      <p>
        O TatuFit é só para maiores de 18 anos. Se você souber de uma conta criada por menor de idade, avise pelo e-mail
        de contato para que ela seja excluída.
      </p>

      <h2>Segurança</h2>
      <p>
        A conexão é sempre criptografada. O login fica num cookie que o site não consegue ler por JavaScript e que
        expira sem uso. Há limite de tentativas de senha, e cada conta só acessa os próprios dados. "Sair" encerra o
        login em todos os aparelhos. Nenhum sistema é totalmente seguro: se um incidente puder causar risco ou dano
        relevante, você e a ANPD serão avisados.
      </p>

      <h2>Cookies e armazenamento no navegador</h2>
      <p>
        O TatuFit usa um único cookie, necessário para manter você conectado. A escolha entre tema claro e escuro fica
        salva no seu navegador. Ao carregar um vídeo, o YouTube pode usar armazenamento no navegador conforme
        a política do Google. O TatuFit não guarda um histórico dos vídeos assistidos.
      </p>

      <h2>Mudanças nesta política</h2>
      <p>
        Se as finalidades, os serviços que recebem os dados ou os seus direitos mudarem, a nova versão aparece ao entrar,
        com o resumo do que mudou, e o uso continua só depois do seu aceite. Se não concordar, você pode baixar os seus
        dados e excluir a conta.
      </p>
    </article>
  )
}
