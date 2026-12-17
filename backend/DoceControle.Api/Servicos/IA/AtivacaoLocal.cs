using System.Net;
using System.Text;

namespace DoceControle.Api.Servicos.IA;

public static class AtivacaoLocal
{
    public static async Task<bool> PrepararAsync(string modelo)
    {
        Console.WriteLine("TatuFit | Configuração local da Anthropic");
        Console.WriteLine("A consulta de acesso usa apenas a chave e o nome do modelo.");
        Console.WriteLine("O uso da IA no site pode gerar cobranças na sua conta da API.");
        var chave = Environment.GetEnvironmentVariable("IA__ChaveApi");
        if (string.IsNullOrWhiteSpace(chave)) chave = Environment.GetEnvironmentVariable("ANTHROPIC_API_KEY");
        if (string.IsNullOrWhiteSpace(chave))
        {
            if (Console.IsInputRedirected)
            {
                Console.WriteLine("Abra o iniciador em uma janela interativa.");
                return false;
            }
            Console.WriteLine("Cole a chave e pressione Enter. A entrada fica oculta. Esc cancela.");
            var entrada = new StringBuilder();
            while (true)
            {
                var tecla = Console.ReadKey(intercept: true);
                if (tecla.Key == ConsoleKey.Escape) return false;
                if (tecla.Key == ConsoleKey.Enter) break;
                if (tecla.Key == ConsoleKey.Backspace && entrada.Length > 0) entrada.Length--;
                else if (!char.IsControl(tecla.KeyChar)) entrada.Append(tecla.KeyChar);
            }
            chave = entrada.ToString().Trim();
        }

        using var http = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false })
            { Timeout = TimeSpan.FromSeconds(15) };
        var erro = await ConferirAsync(http, modelo, chave);
        if (erro != null)
        {
            Console.WriteLine(erro);
            return false;
        }

        Environment.SetEnvironmentVariable("IA__ChaveApi", chave);
        Console.WriteLine("Acesso ao modelo confirmado. Abra o endereço mostrado abaixo.");
        return true;
    }

    public static async Task<string?> ConferirAsync(HttpClient http, string modelo, string chave)
    {
        if (chave.Length == 0 || chave.Any(c => c < '!' || c > '~'))
            return "Confira a chave da API e tente novamente.";
        if (string.IsNullOrWhiteSpace(modelo) || modelo is "." or "..")
            return "Confira o modelo em IA__Modelo.";
        using var consulta = new HttpRequestMessage(HttpMethod.Get,
            "https://api.anthropic.com/v1/models/" + Uri.EscapeDataString(modelo));
        consulta.Headers.Add("anthropic-version", "2023-06-01");
        consulta.Headers.Add("x-api-key", chave);
        try
        {
            using var resposta = await http.SendAsync(consulta, HttpCompletionOption.ResponseHeadersRead);
            return resposta.StatusCode switch
            {
                HttpStatusCode.OK => null,
                HttpStatusCode.Unauthorized => "A Anthropic recusou a chave. Confira a chave da API.",
                HttpStatusCode.Forbidden or HttpStatusCode.NotFound =>
                    "Confira as permissões da chave e o modelo configurado em IA__Modelo.",
                HttpStatusCode.TooManyRequests => "Limite de consultas atingido. Tente novamente mais tarde.",
                _ => "A Anthropic não confirmou o acesso. Tente novamente mais tarde."
            };
        }
        catch (Exception ex) when (ex is HttpRequestException or OperationCanceledException)
        {
            return "Não foi possível consultar a Anthropic. Confira a conexão e tente novamente.";
        }
    }
}
