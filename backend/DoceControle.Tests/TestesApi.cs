using System.Diagnostics;
using System.Net;
using System.Net.Http.Json;
using System.Net.Sockets;
using System.Text.Json.Nodes;
using DoceControle.Api.Dados;
using DoceControle.Api.Dominio;
using DoceControle.Api.Servicos;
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
                consentimentoIA = false, provedorIA = (string?)null, maiorDeIdade = true, versaoTermos = 1,
            });
            conferir(cadastro.IsSuccessStatusCode, "Cadastro");
            var repetido = await http.PostAsJsonAsync("/api/conta/cadastro", new
            {
                nome = "Outro", email = "teste@exemplo.com", senha = "senha-teste-2", consentimentoDadosSaude = true,
                maiorDeIdade = true, versaoTermos = 1,
            });
            conferir(repetido.StatusCode == HttpStatusCode.Conflict, "E-mail único");
            var menor = await http.PostAsJsonAsync("/api/conta/cadastro", new
            {
                nome = "Menor", email = "menor@exemplo.com", senha = "senha-teste-3", consentimentoDadosSaude = true,
                maiorDeIdade = false, versaoTermos = 1,
            });
            conferir(menor.StatusCode == HttpStatusCode.BadRequest
                && (string?)(await menor.Content.ReadFromJsonAsync<JsonNode>())?["codigo"] == "sem_maioridade",
                "Cadastro só para maiores de 18 anos");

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

            await ConferirContaAsync(http, cookies, url, conexao, nome, conferir);
            await ConferirLimpezaAsync(conexao, nome, conferir);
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

            var excluir = await http.PostAsJsonAsync("/api/conta/excluir", new { senha = SenhaNova });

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

    private const string SenhaNova = "senha-nova-teste-2";

    // Cópia do cookie, como se outro aparelho estivesse conectado à mesma conta.
    private static HttpClient OutroAparelho(CookieContainer cookies, string url)
    {
        var copia = new CookieContainer();
        foreach (Cookie cookie in cookies.GetCookies(new Uri(url))) copia.Add(new Uri(url), new Cookie(cookie.Name, cookie.Value));
        return new HttpClient(new HttpClientHandler { CookieContainer = copia }) { BaseAddress = new Uri(url) };
    }

    // Direitos do titular e sessão: exportação, correção de nome, e-mail e senha, termos novos e saída em todos os aparelhos.
    private static async Task ConferirContaAsync(
        HttpClient http, CookieContainer cookies, string url, string conexao, string banco, Action<bool, string> conferir)
    {
        var exportacao = await http.GetAsync("/api/conta/exportar");
        var texto = await exportacao.Content.ReadAsStringAsync();
        var dados = JsonNode.Parse(texto)!;
        conferir(exportacao.IsSuccessStatusCode
            && exportacao.Content.Headers.ContentDisposition?.DispositionType == "attachment"
            && exportacao.Headers.CacheControl?.NoStore == true
            && (string?)dados["conta"]!["email"] == "teste@exemplo.com"
            && dados["planosAlimentares"]!.AsArray().Count == 1
            && dados["refeicoes"]!.AsArray().Count == 2
            && (string?)dados["refeicoes"]![0]!["itens"]![0]!["nome"] == "Arroz branco cozido"
            && dados["treinos"]!.AsArray().Count == 2
            && dados["fichas"]!.AsArray().Count == 1
            && dados["alimentosProprios"]!.AsArray().Count == 1
            && !texto.Contains("senhaHash", StringComparison.OrdinalIgnoreCase)
            && !texto.Contains("versaoSessao", StringComparison.OrdinalIgnoreCase),
            "Exportação traz os dados da conta, sem a senha");

        var nomeNovo = await http.PutAsJsonAsync("/api/conta/nome", new { nome = "  Teste Novo " });
        var nomeVazio = await http.PutAsJsonAsync("/api/conta/nome", new { nome = " " });
        var conta = await http.GetFromJsonAsync<JsonNode>("/api/conta");
        conferir(nomeNovo.IsSuccessStatusCode && nomeVazio.StatusCode == HttpStatusCode.BadRequest && (string?)conta!["nome"] == "Teste Novo",
            "Nome alterado");

        var semSenha = await http.PutAsJsonAsync("/api/conta/email", new { email = "novo@exemplo.com", senha = "errada" });
        var emailNovo = await http.PutAsJsonAsync("/api/conta/email", new { email = " NOVO@exemplo.com ", senha = "senha-teste-1" });
        conta = await http.GetFromJsonAsync<JsonNode>("/api/conta");
        conferir(semSenha.StatusCode == HttpStatusCode.Forbidden && emailNovo.IsSuccessStatusCode && (string?)conta!["email"] == "novo@exemplo.com",
            "E-mail alterado só com a senha atual");

        using (var outro = OutroAparelho(cookies, url))
        {
            var curta = await http.PutAsJsonAsync("/api/conta/senha", new { senhaAtual = "senha-teste-1", novaSenha = "curta-1234" });
            var trocada = await http.PutAsJsonAsync("/api/conta/senha", new { senhaAtual = "senha-teste-1", novaSenha = SenhaNova });
            var aqui = await http.GetAsync("/api/conta");
            var la = await outro.GetAsync("/api/conta");
            conferir(curta.StatusCode == HttpStatusCode.BadRequest && trocada.IsSuccessStatusCode
                && aqui.IsSuccessStatusCode && la.StatusCode == HttpStatusCode.Unauthorized,
                "Senha nova exige 12 caracteres e desconecta os outros aparelhos");
        }

        // Conta anterior à política de 18/12/2026: aceita os termos novos e declara a maioridade.
        var usuarios = new MongoClient(conexao).GetDatabase(banco).GetCollection<MongoDB.Bson.BsonDocument>("usuarios");
        await usuarios.UpdateOneAsync(FilterDefinition<MongoDB.Bson.BsonDocument>.Empty, new MongoDB.Bson.BsonDocument("$set",
            new MongoDB.Bson.BsonDocument { { "VersaoTermos", 0 }, { "MaioridadeDeclaradaEm", MongoDB.Bson.BsonNull.Value } }));
        var pendente = (bool)(await http.GetFromJsonAsync<JsonNode>("/api/conta"))!["termosPendentes"]!;
        var semMaioridade = await http.PostAsJsonAsync("/api/conta/termos", new { versaoTermos = 1, maiorDeIdade = false, consentimentoDadosSaude = true });
        var versaoAntiga = await http.PostAsJsonAsync("/api/conta/termos", new { versaoTermos = 0, maiorDeIdade = true, consentimentoDadosSaude = true });
        var aceitos = await http.PostAsJsonAsync("/api/conta/termos", new { versaoTermos = 1, maiorDeIdade = true, consentimentoDadosSaude = true });
        var resolvido = !(bool)(await http.GetFromJsonAsync<JsonNode>("/api/conta"))!["termosPendentes"]!;
        conferir(pendente && semMaioridade.StatusCode == HttpStatusCode.BadRequest && versaoAntiga.StatusCode == HttpStatusCode.BadRequest
            && aceitos.IsSuccessStatusCode && resolvido,
            "Conta antiga aceita os termos novos com a declaração de maioridade");

        using (var outro = OutroAparelho(cookies, url))
        {
            var saiu = await http.PostAsync("/api/conta/sair", null);
            var la = await outro.GetAsync("/api/conta");
            var entrou = await http.PostAsJsonAsync("/api/conta/entrar", new { email = "novo@exemplo.com", senha = SenhaNova });
            var aqui = await http.GetAsync("/api/conta");
            conferir(saiu.IsSuccessStatusCode && la.StatusCode == HttpStatusCode.Unauthorized && entrou.IsSuccessStatusCode && aqui.IsSuccessStatusCode,
                "Sair encerra o login em todos os aparelhos");
        }
    }

    // Prazo de guarda: somem os contadores da IA com mais de 30 dias e as sugestões confirmadas. O que sobra sai na exclusão.
    private static async Task ConferirLimpezaAsync(string conexao, string banco, Action<bool, string> conferir)
    {
        var db = BancoDeDados.Conectar(conexao, banco);
        var usuario = await db.Usuarios.Find(FilterDefinition<Usuario>.Empty).FirstAsync();
        var hoje = DateOnly.FromDateTime(DateTime.Now);
        await db.UsosIA.InsertManyAsync([
            new UsoIA { UsuarioId = usuario.Id, Data = hoje.AddDays(-31), Quantidade = 2 },
            new UsoIA { UsuarioId = usuario.Id, Data = hoje.AddDays(-30), Quantidade = 1 },
        ]);
        await db.SugestoesIA.InsertManyAsync([
            new SugestaoIA { Id = 9001, UsuarioId = usuario.Id, Confirmada = true, CriadaEm = DateTime.Now.AddDays(-2) },
            new SugestaoIA { Id = 9002, UsuarioId = usuario.Id, Confirmada = false, CriadaEm = DateTime.Now },
        ]);

        var (contadores, sugestoes) = await LimpezaDados.ExecutarAsync(db, hoje);
        var usos = await db.UsosIA.Find(x => x.UsuarioId == usuario.Id).ToListAsync();
        var pendentes = await db.SugestoesIA.Find(s => s.UsuarioId == usuario.Id).ToListAsync();
        conferir(contadores == 1 && sugestoes == 1
            && usos.Count == 1 && usos[0].Data == hoje.AddDays(-30)
            && pendentes.Count == 1 && pendentes[0].Id == 9002,
            "Prazo de guarda apaga contadores da IA com mais de 30 dias e sugestões confirmadas");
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
