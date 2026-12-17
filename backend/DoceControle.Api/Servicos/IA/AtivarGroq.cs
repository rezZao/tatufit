using System.Text;
using DoceControle.Api.Dominio;

namespace DoceControle.Api.Servicos.IA;

public enum EscolhaChave { Cancelar, SemIA, ComChave }

public static class AtivarGroq
{
    public static EscolhaChave SolicitarChave()
    {
        Console.OutputEncoding = Encoding.UTF8;
        Console.WriteLine("  TatuFit   |   Iniciar");
        Console.WriteLine();
        Console.WriteLine("  Para usar a IA (GroqCloud), crie uma chave em https://console.groq.com/keys");
        Console.WriteLine("  e cole aqui com Ctrl+V. Só aparecem asteriscos.");
        Console.WriteLine("  Enter com o campo vazio inicia sem IA. Esc cancela.");
        Console.WriteLine();
        Console.WriteLine("  Com chave, o teste usa uma solicitação da sua cota da GroqCloud.");
        Console.WriteLine("  Envia apenas um exemplo fictício de arroz, sem dados da conta.");
        Console.WriteLine("  A chave digitada vale até fechar a janela.");
        if (Console.IsInputRedirected) return EscolhaChave.SemIA;
        Console.Write("\n  Chave da Groq (Enter = sem IA) > ");
        var entrada = new StringBuilder();
        while (true)
        {
            var tecla = Console.ReadKey(intercept: true);
            if (tecla.Key == ConsoleKey.Escape) return EscolhaChave.Cancelar;
            if (tecla.Key == ConsoleKey.Enter) break;
            if (tecla.Key == ConsoleKey.Backspace && entrada.Length > 0)
            {
                entrada.Length--;
                Console.Write("\b \b");
            }
            else if (!char.IsControl(tecla.KeyChar) && entrada.Length < 256)
            {
                entrada.Append(tecla.KeyChar);
                Console.Write('*');
            }
        }
        Console.WriteLine();
        var chave = entrada.ToString().Trim();
        entrada.Clear();
        if (chave.Length == 0) return EscolhaChave.SemIA;
        if (chave.Any(c => c < '!' || c > '~'))
        {
            Console.WriteLine("  Confira a chave e abra Iniciar-TatuFit.cmd de novo.");
            return EscolhaChave.Cancelar;
        }
        Environment.SetEnvironmentVariable("GROQ_API_KEY", chave);
        return EscolhaChave.ComChave;
    }

    public static async Task<bool> TestarAsync(IServicoIA ia)
    {
        Console.WriteLine("  Testando a leitura de uma refeição fictícia na GroqCloud...");
        try
        {
            var arroz = new Alimento { Nome = "Arroz branco cozido", PorcaoDescricao = "4 colheres", PorcaoPadraoG = 100 };
            var resposta = await ia.IdentificarPorTextoAsync("100 g de arroz branco cozido", [arroz], CancellationToken.None);
            if (resposta.Itens.Count != 1 || resposta.Itens[0].QuantidadeG != 100 ||
                !string.Equals(resposta.Itens[0].AlimentoBase, arroz.Nome, StringComparison.OrdinalIgnoreCase))
            {
                Console.WriteLine("  A GroqCloud respondeu, mas o teste de identificação do arroz falhou.");
                return false;
            }
            Console.WriteLine("  Teste aprovado. Acesse Conta e confira a autorização para usar a GroqCloud.");
            return true;
        }
        catch (IAIndisponivelException e)
        {
            Console.WriteLine("  " + e.Message);
            return false;
        }
    }
}
