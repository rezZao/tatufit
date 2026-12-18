using System.Diagnostics;
using System.Net;
using System.Net.Http.Json;
using System.Net.Sockets;
using System.Text.Json.Nodes;
using MongoDB.Driver;

// Fluxo principal pela API real com MongoDB, sem IA. Usa um banco descartável apagado ao final.
public static class TestesApi
{
    public static async Task ExecutarAsync(string conexao, Action<bool, string> conferir)
    {
        var nome = "tatufit_teste_" + Guid.NewGuid().ToString("N")[..12] + "_api";
        try
        {
            await FluxoAsync(conexao, nome, conferir);
        }
        finally
        {
            await new MongoClient(conexao).DropDatabaseAsync(nome);
        }
    }

    private static async Task FluxoAsync(string conexao, string nome, Action<bool, string> conferir)
    {
        var cookies = new CookieContainer();
        string url;
        using (var api = await IniciarAsync(conexao, nome))
        {
            url = api.Url;
            using var http = new HttpClient(new HttpClientHandler { CookieContainer = cookies }) { BaseAddress = new Uri(url) };

            var cadastro = await http.PostAsJsonAsync("/api/conta/cadastro", new
            {
                nome = "Teste", email = "teste@exemplo.com", senha = "senha-teste-1", consentimentoDadosSaude = true,
                consentimentoIA = false, provedorIA = (string?)null,
            });
            conferir(cadastro.IsSuccessStatusCode, "Cadastro");
            var repetido = await http.PostAsJsonAsync("/api/conta/cadastro", new
            {
                nome = "Outro", email = "teste@exemplo.com", senha = "senha-teste-2", consentimentoDadosSaude = true,
            });
            conferir(repetido.StatusCode == HttpStatusCode.Conflict, "E-mail único");

            await ConferirSegurancaAsync(http, conferir);

            var hoje = DateTime.Now.ToString("yyyy-MM-dd");
            var metas = await http.PutAsJsonAsync("/api/metas", new
            {
                limiteCarboDia = 120, metaCaloriasDia = 2000, percentualTreino = 50, metaProteinaDia = (double?)null,
                divisaoPersonalizada = false, hoje,
                refeicoes = new[] { new { nome = "Almoço", horario = "12:00" }, new { nome = "Jantar", horario = "19:00" } },
            });
            var plano = await metas.Content.ReadFromJsonAsync<JsonNode>();
            conferir(metas.IsSuccessStatusCode && plano!["refeicoes"]!.AsArray().Count == 2, "Meta do dia");
            var segunda = await http.PutAsJsonAsync("/api/metas", new
            {
                limiteCarboDia = 100, metaCaloriasDia = 1800, percentualTreino = 50, divisaoPersonalizada = false, hoje,
                refeicoes = new[] { new { nome = "Almoço", horario = "12:00" } },
            });
            var vigente = await http.GetFromJsonAsync<JsonNode>("/api/metas?data=" + hoje);
            conferir(segunda.IsSuccessStatusCode && (double)vigente!["metaCaloriasDia"]! == 1800, "Segunda meta no mesmo dia substitui a primeira");

            var alimentos = await http.GetFromJsonAsync<JsonArray>("/api/alimentos?busca=arroz%20branco%20cozido");
            var arroz = (int)alimentos![0]!["id"]!;
            var almoco = DateTime.Today.AddHours(12).AddMinutes(30);
            var refeicao = await http.PostAsJsonAsync("/api/refeicoes", new
            {
                dataHora = almoco.ToString("yyyy-MM-ddTHH:mm:ss"), refeicao = "Almoço",
                itens = new[] { new { alimentoId = arroz, quantidadeG = 400.0, daSugestao = false } },
            });
            var gravada = await refeicao.Content.ReadFromJsonAsync<JsonNode>();
            var idRefeicao = (int)gravada!["registro"]!["id"]!;
            conferir(refeicao.IsSuccessStatusCode && gravada["avisos"]!.AsArray().Count > 0
                && (string)gravada["registro"]!["dataHora"]! == almoco.ToString("yyyy-MM-ddTHH:mm:ss"),
                "Refeição gravada com hora local e aviso de limite");

            var editada = await http.PutAsJsonAsync($"/api/refeicoes/{idRefeicao}", new
            {
                dataHora = almoco.ToString("yyyy-MM-ddTHH:mm:ss"), refeicao = "Almoço",
                itens = new[] { new { alimentoId = arroz, quantidadeG = 100.0, daSugestao = false } },
            });
            var dia = await http.GetFromJsonAsync<JsonNode>("/api/dia?data=" + hoje);
            conferir(editada.IsSuccessStatusCode && Math.Abs((double)dia!["carboConsumido"]! - 28.1) < 0.01, "Edição recalcula o dia");

            var proprio = await http.PostAsJsonAsync("/api/alimentos", new
            {
                nome = "Bolo de teste", carboPor100g = 50, proteinaPor100g = 5, gorduraPor100g = 10, porcaoPadraoG = 80,
                porcaoDescricao = "1 fatia", origem = "Manual",
            });
            var idProprio = (int)(await proprio.Content.ReadFromJsonAsync<JsonNode>())!["id"]!;
            await http.PostAsJsonAsync("/api/refeicoes", new
            {
                dataHora = DateTime.Today.AddHours(19).ToString("yyyy-MM-ddTHH:mm:ss"), refeicao = "Jantar",
                itens = new[] { new { alimentoId = idProprio, quantidadeG = 80.0, daSugestao = false } },
            });
            var exclusao = await http.DeleteAsync($"/api/alimentos/{idProprio}");
            conferir(exclusao.StatusCode == HttpStatusCode.Conflict, "Alimento usado numa refeição não é excluído");

            var treino = await http.PostAsJsonAsync("/api/treinos", new
            {
                dataHora = DateTime.Today.AddHours(7).ToString("yyyy-MM-ddTHH:mm:ss"), atividade = "Caminhada",
                intensidade = "Moderada", minutos = 60, pesoKg = 80.0,
            });
            dia = await http.GetFromJsonAsync<JsonNode>("/api/dia?data=" + hoje);
            conferir(treino.IsSuccessStatusCode && dia!["treinos"]!.AsArray().Count == 1 && (double)dia["ajusteTreino"]! > 0,
                "Treino entra no dia e ajusta a meta");

            var ficha = await http.PostAsJsonAsync("/api/fichas", new
            {
                nome = "Ficha A", exercicios = new[] { new { codigo = "supino", series = 2, repeticoes = 10, cargaKg = 20.0 } },
            });
            var idFicha = (int)(await ficha.Content.ReadFromJsonAsync<JsonNode>())!["id"]!;
            var inicio = await http.PostAsync($"/api/fichas/{idFicha}/iniciar", null);
            var sessao = await inicio.Content.ReadFromJsonAsync<JsonNode>();
            var outra = await http.PostAsync($"/api/fichas/{idFicha}/iniciar", null);
            conferir(inicio.IsSuccessStatusCode && outra.StatusCode == HttpStatusCode.Conflict, "Um treino em andamento por vez");

            var idSessao = (string)sessao!["id"]!;
            var serie = new { versao = 0, series = new[] { new { codigo = "supino", numero = 1, repeticoes = 10, cargaKg = 20.0 } } };
            var progresso = await http.PutAsJsonAsync($"/api/fichas/sessao/{idSessao}", serie);
            var antiga = await http.PutAsJsonAsync($"/api/fichas/sessao/{idSessao}", serie);
            conferir(progresso.IsSuccessStatusCode && antiga.StatusCode == HttpStatusCode.Conflict, "Versão da sessão impede sobrescrita");

            var finalizar = new
            {
                dataHora = DateTime.Today.AddHours(8).ToString("yyyy-MM-ddTHH:mm:ss"), atividade = "Musculação",
                intensidade = "Moderada", minutos = 40, pesoKg = 80.0, sessaoId = idSessao, versao = 1,
            };
            var concluido = await http.PostAsJsonAsync("/api/treinos", finalizar);
            var duplicado = await http.PostAsJsonAsync("/api/treinos", finalizar);
            var lista = await http.GetFromJsonAsync<JsonNode>("/api/fichas");
            conferir(concluido.IsSuccessStatusCode && duplicado.StatusCode == HttpStatusCode.Conflict && lista!["sessao"] is null,
                "Sessão vira um único registro no diário");
        }

        // As chaves do login ficam no banco: a sessão continua depois de reiniciar a API.
        using (var api = await IniciarAsync(conexao, nome))
        {
            foreach (Cookie cookie in cookies.GetCookies(new Uri(url))) cookies.Add(new Uri(api.Url), new Cookie(cookie.Name, cookie.Value));
            using var http = new HttpClient(new HttpClientHandler { CookieContainer = cookies }) { BaseAddress = new Uri(api.Url) };
            var conta = await http.GetAsync("/api/conta");
            conferir(conta.IsSuccessStatusCode, "Login mantido após reiniciar a API");

            // Cópia do cookie, como se outro aparelho continuasse conectado depois da exclusão.
            var outroAparelho = new CookieContainer();
            foreach (Cookie cookie in cookies.GetCookies(new Uri(api.Url))) outroAparelho.Add(new Uri(api.Url), new Cookie(cookie.Name, cookie.Value));

            var excluir = await http.PostAsJsonAsync("/api/conta/excluir", new { senha = "senha-teste-1" });

            using var antigo = new HttpClient(new HttpClientHandler { CookieContainer = outroAparelho }) { BaseAddress = new Uri(api.Url) };
            var leitura = await antigo.GetAsync("/api/dia?data=" + DateTime.Now.ToString("yyyy-MM-dd"));
            var gravacao = await antigo.PostAsJsonAsync("/api/treinos", new
            {
                dataHora = DateTime.Today.AddHours(9).ToString("yyyy-MM-ddTHH:mm:ss"), atividade = "Caminhada",
                intensidade = "Leve", minutos = 30, pesoKg = 80.0,
            });
            conferir(leitura.StatusCode == HttpStatusCode.Unauthorized && gravacao.StatusCode == HttpStatusCode.Unauthorized,
                "Cookie de conta excluída não lê nem grava");

            var banco = new MongoClient(conexao).GetDatabase(nome);
            var restantes = 0L;
            foreach (var colecao in new[] { "usuarios", "planos", "refeicoes", "treinos", "fichas", "sessoesTreino", "sugestoesIA", "usosIA" })
                restantes += await banco.GetCollection<MongoDB.Bson.BsonDocument>(colecao).CountDocumentsAsync(FilterDefinition<MongoDB.Bson.BsonDocument>.Empty);
            var proprios = await banco.GetCollection<MongoDB.Bson.BsonDocument>("alimentos")
                .CountDocumentsAsync(new MongoDB.Bson.BsonDocument("UsuarioId", new MongoDB.Bson.BsonDocument("$ne", MongoDB.Bson.BsonNull.Value)));
            conferir(excluir.IsSuccessStatusCode && restantes == 0 && proprios == 0, "Exclusão da conta remove todos os dados dela");
        }
    }

    // Cabeçalhos, origem do pedido, tamanho do corpo e tentativas de senha (limite de 3 só neste teste).
    private static async Task ConferirSegurancaAsync(HttpClient http, Action<bool, string> conferir)
    {
        var conta = await http.GetAsync("/api/conta");
        var h = conta.Headers;
        conferir(conta.IsSuccessStatusCode
            && h.CacheControl?.NoStore == true
            && h.TryGetValues("X-Content-Type-Options", out var nosniff) && nosniff.Single() == "nosniff"
            && h.TryGetValues("X-Frame-Options", out var quadro) && quadro.Single() == "DENY"
            && h.TryGetValues("Content-Security-Policy", out var csp) && csp.Single().Contains("frame-ancestors 'none'")
            && !h.Contains("Server"),
            "Cabeçalhos de segurança e resposta sem cache");

        using var deFora = new HttpRequestMessage(HttpMethod.Put, "/api/conta/consentimento-ia")
        {
            Content = JsonContent.Create(new { consentir = false }),
        };
        deFora.Headers.Add("Sec-Fetch-Site", "cross-site");
        var recusado = await http.SendAsync(deFora);
        using var doSite = new HttpRequestMessage(HttpMethod.Put, "/api/conta/consentimento-ia")
        {
            Content = JsonContent.Create(new { consentir = false }),
        };
        doSite.Headers.Add("Sec-Fetch-Site", "same-origin");
        var aceito = await http.SendAsync(doSite);
        conferir(recusado.StatusCode == HttpStatusCode.Forbidden
            && (string?)(await recusado.Content.ReadFromJsonAsync<JsonNode>())?["codigo"] == "origem_invalida"
            && aceito.IsSuccessStatusCode,
            "Pedido de outro site recusado e do próprio site aceito");

        var enorme = new ByteArrayContent(new byte[11 * 1024 * 1024]);
        enorme.Headers.ContentType = new("application/json");
        var grande = await http.PostAsync("/api/ia/sugestoes/texto", enorme);
        conferir(grande.StatusCode == HttpStatusCode.RequestEntityTooLarge, "Corpo acima de 10 MB recusado");

        var tentativas = new List<HttpStatusCode>();
        for (var i = 0; i < 3; i++)
            tentativas.Add((await http.PostAsJsonAsync("/api/conta/entrar", new { email = "ninguem@exemplo.com", senha = "errada-" + i })).StatusCode);
        var bloqueio = await http.PostAsJsonAsync("/api/conta/entrar", new { email = "NINGUEM@exemplo.com", senha = "outra" });
        conferir(tentativas.All(s => s == HttpStatusCode.Unauthorized)
            && bloqueio.StatusCode == HttpStatusCode.TooManyRequests
            && (string?)(await bloqueio.Content.ReadFromJsonAsync<JsonNode>())?["codigo"] == "login_bloqueado",
            "Tentativas de senha bloqueadas por e-mail, mesmo sem conta");
    }

    private sealed class Api(Process processo, string url) : IDisposable
    {
        public string Url => url;
        public void Dispose()
        {
            if (!processo.HasExited) processo.Kill(entireProcessTree: true);
            processo.WaitForExit(5000);
            processo.Dispose();
        }
    }

    private static async Task<Api> IniciarAsync(string conexao, string nome)
    {
        var pasta = LocalizarApi();
        var reserva = new TcpListener(IPAddress.Loopback, 0);
        reserva.Start();
        var porta = ((IPEndPoint)reserva.LocalEndpoint).Port;
        reserva.Stop();
        var url = $"http://127.0.0.1:{porta}";

        var inicio = new ProcessStartInfo("dotnet", "DoceControle.dll")
        {
            WorkingDirectory = pasta, UseShellExecute = false, RedirectStandardOutput = true, RedirectStandardError = true,
            RedirectStandardInput = true, CreateNoWindow = true,
        };
        inicio.Environment["ASPNETCORE_ENVIRONMENT"] = "Development";
        inicio.Environment["ASPNETCORE_URLS"] = url;
        inicio.Environment["Hospedagem__Local"] = "true";
        inicio.Environment["Hospedagem__AbrirNavegador"] = "false";
        inicio.Environment["IA__AtivarGroq"] = "false";
        inicio.Environment["GROQ_API_KEY"] = "";
        inicio.Environment["Mongo__ConexaoUrl"] = conexao;
        inicio.Environment["Mongo__NomeBanco"] = nome;
        inicio.Environment["Seguranca__TentativasLogin"] = "3";
        var processo = Process.Start(inicio)!;
        var log = new System.Text.StringBuilder();
        processo.OutputDataReceived += (_, e) => log.AppendLine(e.Data);
        processo.ErrorDataReceived += (_, e) => log.AppendLine(e.Data);
        processo.BeginOutputReadLine();
        processo.BeginErrorReadLine();

        using var http = new HttpClient();
        for (var i = 0; i < 150 && !processo.HasExited; i++)
        {
            try
            {
                if ((await http.GetAsync(url + "/saude")).IsSuccessStatusCode) return new Api(processo, url);
            }
            catch (HttpRequestException) { }
            await Task.Delay(200);
        }
        if (!processo.HasExited) processo.Kill(entireProcessTree: true);
        throw new InvalidOperationException("A API não iniciou. " + log);
    }

    // A API compilada fica ao lado dos testes ou na pasta do projeto da API.
    private static string LocalizarApi()
    {
        var aqui = AppContext.BaseDirectory;
        if (File.Exists(Path.Combine(aqui, "DoceControle.runtimeconfig.json"))) return aqui;
        var configuracao = new DirectoryInfo(aqui).Parent!.Name;
        var projeto = Path.GetFullPath(Path.Combine(aqui, "..", "..", "..", "..", "DoceControle.Api", "bin", configuracao, "net10.0"));
        if (File.Exists(Path.Combine(projeto, "DoceControle.dll"))) return projeto;
        throw new InvalidOperationException("Compile a API antes dos testes.");
    }
}
