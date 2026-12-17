using DoceControle.Api.Servicos.IA;
using DoceControle.Api.Dominio;

// Verificações determinísticas, sem servidor e sem dependência de um executor de testes.
var total = 0;
void Conferir(bool condicao, string cenario)
{
    if (!condicao) throw new InvalidOperationException(cenario);
    total++;
}

Conferir(Regras.EstimarCalorias(10, 5, 2) == 78, "Energia estimada pelos macronutrientes");
Conferir(Regras.Nutriente(50, 78) == 39, "Energia proporcional à porção");
Conferir(Regras.CaloriasAtivas(1, 60, 50) == 0, "Desconto do repouso");
Conferir(Regras.CaloriasAtivas(6, 60, 30) == 150, "Duração em minutos");
Conferir(Regras.CaloriasAtivas(3.8, 75, 35) == 122.5, "Atividade moderada");
Conferir(Regras.AjustarMeta(null, 50, 300) == (0, (double?)null), "Sem meta base");
Conferir(Regras.AjustarMeta(2000, null, 300) == (0, 2000), "Percentual ausente");
Conferir(Regras.AjustarMeta(2000, 0, 300) == (0, 2000), "Ajuste desativado");
Conferir(Regras.AjustarMeta(2000, 50, 300) == (150, 2150), "Ajuste parcial");
Conferir(Regras.AjustarMeta(2000, 100, 300) == (300, 2300), "Ajuste integral");
Conferir(Regras.AjustarMeta(2000, 33, 125) == (41.3, 2041.3), "Arredondamento do ajuste");
var segredoTemporario = Guid.NewGuid().ToString();
using var cliente = new HttpClient(new ConsultaSimulada(segredoTemporario));
Conferir(await AtivacaoLocal.ConferirAsync(cliente, "teste", segredoTemporario) == null, "Consulta do modelo");
var recusa = await AtivacaoLocal.ConferirAsync(cliente, "teste", segredoTemporario + "x");
Conferir(recusa != null && !recusa.Contains(segredoTemporario), "Recusa sem divulgar a chave");
Console.WriteLine($"{total} verificações aprovadas.");

sealed class ConsultaSimulada(string esperado) : HttpMessageHandler
{
    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage pedido, CancellationToken ct)
    {
        if (pedido.Method != HttpMethod.Get || pedido.Content != null ||
            pedido.RequestUri?.AbsoluteUri != "https://api.anthropic.com/v1/models/teste" ||
            pedido.Headers.GetValues("anthropic-version").Single() != "2023-06-01")
            throw new InvalidOperationException("Consulta inesperada");
        var chave = pedido.Headers.GetValues("x-api-key").Single();
        return Task.FromResult(new HttpResponseMessage(chave == esperado
            ? System.Net.HttpStatusCode.OK : System.Net.HttpStatusCode.Unauthorized)
            { Content = new StringContent(chave) });
    }
}
