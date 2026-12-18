using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using DoceControle.Api.Dados;
using DoceControle.Api.Dominio;
using DoceControle.Api.Endpoints;
using DoceControle.Api.Servicos;
using DoceControle.Api.Servicos.IA;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.DataProtection.KeyManagement;

// o programa pode ser aberto de qualquer pasta; fora do desenvolvimento usa a pasta do executável
var emDesenvolvimento = string.Equals(
    Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT"), "Development", StringComparison.OrdinalIgnoreCase);
var builder = WebApplication.CreateBuilder(new WebApplicationOptions
{
    Args = args,
    ContentRootPath = emDesenvolvimento ? null : AppContext.BaseDirectory,
});
var config = builder.Configuration;

// Pasta do SQLite da versão anterior. Serve só para a importação única para o MongoDB.
var baseDoUsuario = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
var pastaBase = config["Dados:Pasta"]
    ?? Path.Combine(string.IsNullOrEmpty(baseDoUsuario) ? Path.GetTempPath() : baseDoUsuario, "DoceControle");
var pastaDoUsuario = Path.Combine(pastaBase, "dieta");

// fase de teste: só neste computador, em HTTP no localhost (fora dele precisa de HTTPS)
var hospedagemLocal = config.GetValue("Hospedagem:Local", true);
var abrirNavegador = config.GetValue("Hospedagem:AbrirNavegador", !emDesenvolvimento);

// O banco é o MongoDB (Atlas). A conexão vem só do ambiente: Mongo__ConexaoUrl e, opcionalmente, Mongo__NomeBanco.
Console.OutputEncoding = System.Text.Encoding.UTF8;
var conexaoMongo = config["Mongo:ConexaoUrl"];
var nomeBanco = config["Mongo:NomeBanco"] is { Length: > 0 } nome ? nome : "tatufit";
if (string.IsNullOrWhiteSpace(conexaoMongo))
{
    Console.WriteLine("  Falta a conexão com o MongoDB (variável Mongo__ConexaoUrl).");
    Console.WriteLine("  Siga a seção \"Conectar o MongoDB\" do README.md.");
    Environment.ExitCode = 1;
    return;
}
BancoDeDados banco;
try
{
    banco = BancoDeDados.Conectar(conexaoMongo, nomeBanco);
}
catch (Exception ex) when (ex is MongoDB.Driver.MongoConfigurationException or ArgumentException)
{
    Console.WriteLine("  A conexão do MongoDB não está no formato esperado (mongodb+srv://...). Confira Mongo__ConexaoUrl.");
    Environment.ExitCode = 1;
    return;
}

// Cópia única do SQLite anterior: dotnet DoceControle.dll --importar-sqlite [caminho do dieta.db]
var posicaoImportar = Array.IndexOf(args, "--importar-sqlite");
if (posicaoImportar >= 0)
{
    var caminho = posicaoImportar + 1 < args.Length ? args[posicaoImportar + 1] : Path.Combine(pastaDoUsuario, "dieta.db");
    var chaves = Path.Combine(Path.GetDirectoryName(Path.GetFullPath(caminho))!, "chaves");
    Console.OutputEncoding = System.Text.Encoding.UTF8;
    Console.WriteLine($"  Importando {caminho} para o banco \"{nomeBanco}\"...");
    try
    {
        var resumo = await ImportadorSqlite.ImportarAsync(banco, caminho, chaves);
        foreach (var (colecao, quantidade) in resumo.Copiados) Console.WriteLine($"  {colecao}: {quantidade}");
        Console.WriteLine($"  chaves de sessão: {resumo.Chaves}");
        Console.WriteLine("  Importação concluída. O arquivo SQLite continua no lugar como backup.");
    }
    catch (Exception ex) when (ex is InvalidOperationException or MongoDB.Driver.MongoException or TimeoutException)
    {
        Console.WriteLine("  A importação não foi concluída: " + ex.Message);
        Environment.ExitCode = 1;
    }
    return;
}

if (args.Contains("--atualizar-fibras") || args.Contains("--conferir-fibras"))
{
    try
    {
        if (args.Contains("--atualizar-fibras"))
        {
            var quantidade = await CargaInicial.AtualizarFibrasAsync(banco, Path.Combine(AppContext.BaseDirectory, "Dados", "alimentos.json"));
            Console.WriteLine($"Alimentos atualizados {quantidade}.");
        }
        Console.WriteLine(await CargaInicial.CoberturaAsync(banco));
    }
    catch (Exception erro)
    {
        Console.Error.WriteLine($"Falha ao verificar as fibras ({erro.GetType().Name}).");
        Environment.ExitCode = 1;
    }
    return;
}

// Índices e carga inicial de alimentos. Falhas de rede aparecem antes de pedir a chave da IA.
try
{
    await CargaInicial.PrepararAsync(banco, Path.Combine(AppContext.BaseDirectory, "Dados", "alimentos.json"));
}
catch (Exception ex) when (ex is TimeoutException or MongoDB.Driver.MongoException)
{
    Console.OutputEncoding = System.Text.Encoding.UTF8;
    Console.WriteLine("  Não consegui acessar o MongoDB. Confira a conexão, o usuário e a senha do banco");
    Console.WriteLine("  e, no Atlas, se o endereço deste computador está liberado em Network Access.");
    Console.WriteLine("  Detalhe: " + ex.GetType().Name);
    Environment.ExitCode = 1;
    return;
}

// nome da aplicação e chaves fixos, para o login valer em qualquer cópia do programa e após reinícios
builder.Services.AddDataProtection()
    .SetApplicationName("DoceControle")
    .AddKeyManagementOptions(o => o.XmlRepository = new ChavesSessaoMongo(banco.ChavesSessao));

// sem endereço definido, usa a primeira porta livre a partir da 5187
if (string.IsNullOrWhiteSpace(config["urls"]))
    builder.WebHost.UseUrls($"http://localhost:{PortaLivre(5187)}");

// Sem o cabeçalho "Server" e com teto no tamanho do corpo das requisições.
builder.WebHost.ConfigureKestrel(o =>
{
    o.AddServerHeader = false;
    o.Limits.MaxRequestBodySize = Seguranca.MaxBytesRequisicao;
});

builder.Services.AddSingleton(banco);
builder.Services.AddSingleton<ProtecaoLogin>();
builder.Services.AddSingleton<ContasAtivas>();
builder.Services.AddHostedService<LimpezaDados>();

builder.Services.AddScoped<ServicoDia>();
builder.Services.AddSingleton<IPasswordHasher<Usuario>, PasswordHasher<Usuario>>();
builder.Services.AddSingleton<IProvedorPagamento, ProvedorPagamentoSimulado>();

// sem chave, a IA fica desativada e o registro manual continua funcionando
var modoInterativo = emDesenvolvimento && hospedagemLocal && config.GetValue<bool>("IA:AtivarGroq");
var ativarGroq = modoInterativo;
if (modoInterativo && string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("GROQ_API_KEY")))
{
    // Iniciar-TatuFit.cmd pergunta a chave. Campo vazio inicia sem IA; Esc cancela.
    switch (AtivarGroq.SolicitarChave())
    {
        case EscolhaChave.Cancelar:
            Environment.ExitCode = 1;
            return;
        case EscolhaChave.SemIA:
            ativarGroq = false;
            break;
    }
}
var chaveGroq = Environment.GetEnvironmentVariable("GROQ_API_KEY")?.Trim();
var temChaveIA = !string.IsNullOrWhiteSpace(chaveGroq);
if (modoInterativo)
{
    // A variável temporária não deve ser herdada pelo navegador.
    Environment.SetEnvironmentVariable("GROQ_API_KEY", null);
    abrirNavegador = config["IA:Simulador"] is null;
}
if (temChaveIA)
{
    var destino = new Uri("https://api.groq.com/openai/v1/");
    // Testes de integração usam somente loopback e uma credencial fictícia.
    if (emDesenvolvimento && config["IA:Simulador"] is { } url)
    {
        destino = new Uri(url);
        if (!destino.IsLoopback || destino.Scheme != "http" || !Guid.TryParse(chaveGroq, out _))
            throw new InvalidOperationException("O simulador exige um servidor local e dados fictícios.");
    }
    builder.Services.AddHttpClient<IServicoIA, ServicoIAGroq>(cliente =>
    {
        cliente.BaseAddress = destino;
        cliente.Timeout = TimeSpan.FromSeconds(config.GetValue("IA:TempoLimiteSegundos", 30));
        cliente.DefaultRequestHeaders.Authorization = new("Bearer", chaveGroq);
    }).ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler { AllowAutoRedirect = false });
}
else builder.Services.AddSingleton<IServicoIA, ServicoIANaoConfigurado>();

builder.Services.AddHttpClient<IConsultaCodigoBarras, ConsultaOpenFoodFacts>(cliente =>
{
    cliente.BaseAddress = new Uri(config["CodigoBarras:UrlBase"] ?? "https://world.openfoodfacts.org/");
    cliente.Timeout = TimeSpan.FromSeconds(8);
    cliente.DefaultRequestHeaders.UserAgent.ParseAdd("TatuFit/1.0 (diario alimentar)");
});

builder.Services.ConfigureHttpJsonOptions(o =>
    o.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));

// sessão em cookie HttpOnly, encerrada por inatividade
builder.Services
    .AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(o =>
    {
        o.Cookie.Name = "dococontrole.sessao";
        o.Cookie.HttpOnly = true;
        o.Cookie.SameSite = SameSiteMode.Strict;
        o.Cookie.SecurePolicy = emDesenvolvimento || hospedagemLocal
            ? CookieSecurePolicy.SameAsRequest
            : CookieSecurePolicy.Always;
        o.ExpireTimeSpan = TimeSpan.FromMinutes(config.GetValue("Sessao:MinutosInatividade", 60));
        o.SlidingExpiration = true;
        // É uma API: responde 401/403 em vez de redirecionar para uma página de login.
        o.Events.OnRedirectToLogin = ctx => { ctx.Response.StatusCode = 401; return Task.CompletedTask; };
        o.Events.OnRedirectToAccessDenied = ctx => { ctx.Response.StatusCode = 403; return Task.CompletedTask; };
        // Conta excluída ou login encerrado ao sair ou trocar a senha: o cookie que sobrou em outro aparelho é recusado e apagado.
        o.Events.OnValidatePrincipal = async ctx =>
        {
            var contas = ctx.HttpContext.RequestServices.GetRequiredService<ContasAtivas>();
            var valido = int.TryParse(ctx.Principal?.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value, out var id)
                && await contas.VersaoSessaoAsync(id, ctx.HttpContext.RequestAborted) is { } versao
                && versao == Sessao.VersaoDoCookie(ctx.Principal!);
            if (valido) return;
            ctx.RejectPrincipal();
            await ctx.HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        };
    });
builder.Services.AddAuthorization();

// Freia tentativas repetidas de login e de cadastro vindas do mesmo endereço.
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddPolicy("entrada", http => RateLimitPartition.GetFixedWindowLimiter(
        http.Connection.RemoteIpAddress?.ToString() ?? "desconhecido",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(1) }));
    // Teto geral da API por endereço, folgado para o uso normal; protege o banco gratuito de abusos.
    var porMinuto = config.GetValue("Seguranca:RequisicoesPorMinuto", 600);
    o.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(http =>
        http.Request.Path.StartsWithSegments("/api")
            ? RateLimitPartition.GetFixedWindowLimiter(
                http.Connection.RemoteIpAddress?.ToString() ?? "desconhecido",
                _ => new FixedWindowRateLimiterOptions { PermitLimit = porMinuto, Window = TimeSpan.FromMinutes(1) })
            : RateLimitPartition.GetNoLimiter("site"));
});

var app = builder.Build();

if (ativarGroq && !await AtivarGroq.TestarAsync(app.Services.GetRequiredService<IServicoIA>()))
{
    Console.WriteLine("  Confira a chave ou a cota. Abra Iniciar-TatuFit.cmd de novo e deixe o campo vazio para iniciar sem IA.");
    Environment.ExitCode = 1;
    return;
}


if (!emDesenvolvimento && !hospedagemLocal)
{
    // atrás do proxy da hospedagem (e da Vercel): o HTTPS e o IP do visitante vêm nos cabeçalhos X-Forwarded
    var encaminhados = new ForwardedHeadersOptions
    {
        ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto,
        ForwardLimit = null,
    };
    encaminhados.KnownIPNetworks.Clear();
    encaminhados.KnownProxies.Clear();
    app.UseForwardedHeaders(encaminhados);
    app.UseHsts();
    app.UseHttpsRedirection();
}

app.UseCabecalhosSeguranca();
app.UseProtecaoOrigem();
app.UseDefaultFiles();
app.UseStaticFiles();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/saude", () => Results.Ok("ok")).AllowAnonymous(); // a hospedagem usa para saber se a API está de pé

var api = app.MapGroup("/api").RequireAuthorization();
api.MapConta();
api.MapMetas();
api.MapTreinos();
api.MapFichas();
api.MapAlimentos();
api.MapRegistros();
api.MapIA();
api.MapFallback(() => Results.NotFound()).AllowAnonymous();

// O site (frontend compilado em wwwroot) cuida das demais rotas.
app.MapFallbackToFile("index.html").AllowAnonymous();

// Ao iniciar, mostra onde está o site e, se for o caso, abre o navegador.
app.Lifetime.ApplicationStarted.Register(() =>
{
    var endereco = app.Urls.FirstOrDefault() ?? "http://localhost:5187";
    if (!emDesenvolvimento || config.GetValue<bool>("Hospedagem:MostrarEndereco"))
    {
        Console.OutputEncoding = System.Text.Encoding.UTF8;
        Console.WriteLine();
        Console.WriteLine("  TatuFit está rodando (versão de teste, só para este computador).");
        Console.WriteLine($"  Endereço: {endereco}");
        Console.WriteLine($"  Banco: MongoDB ({nomeBanco})");
        Console.WriteLine(temChaveIA
            ? "  IA: GroqCloud configurada."
            : "  IA: desativada (sem chave). O registro manual funciona normalmente.");
        Console.WriteLine();
        Console.WriteLine("  Para encerrar, feche esta janela.");
        Console.WriteLine();
    }

    if (!abrirNavegador) return;
    try
    {
        System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(endereco) { UseShellExecute = true });
    }
    catch (Exception)
    {
        Console.WriteLine($"  Não consegui abrir o navegador. Abra este endereço nele: {endereco}");
    }
});

app.Run();

static int PortaLivre(int inicial)
{
    for (var porta = inicial; porta < inicial + 20; porta++)
    {
        try
        {
            var teste = new System.Net.Sockets.TcpListener(System.Net.IPAddress.Loopback, porta);
            teste.Start();
            teste.Stop();
            return porta;
        }
        catch (System.Net.Sockets.SocketException)
        {
            // Porta ocupada: tenta a próxima.
        }
    }
    return inicial;
}
