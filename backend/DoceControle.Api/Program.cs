using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using DoceControle.Api.Dados;
using DoceControle.Api.Dominio;
using DoceControle.Api.Endpoints;
using DoceControle.Api.Servicos;
using DoceControle.Api.Servicos.IA;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

// o programa pode ser aberto de qualquer pasta; fora do desenvolvimento usa a pasta do executável
var emDesenvolvimento = string.Equals(
    Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT"), "Development", StringComparison.OrdinalIgnoreCase);
var builder = WebApplication.CreateBuilder(new WebApplicationOptions
{
    Args = args,
    ContentRootPath = emDesenvolvimento ? null : AppContext.BaseDirectory,
});
var config = builder.Configuration;

// Mantém os dados e as chaves deste banco separados dos da versão anterior.
var baseDoUsuario = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
var pastaBase = config["Dados:Pasta"]
    ?? Path.Combine(string.IsNullOrEmpty(baseDoUsuario) ? Path.GetTempPath() : baseDoUsuario, "DoceControle");
var pastaDoUsuario = Path.Combine(pastaBase, "dieta");

// fase de teste: só neste computador, em HTTP no localhost (fora dele precisa de HTTPS)
var hospedagemLocal = config.GetValue("Hospedagem:Local", true);
var abrirNavegador = config.GetValue("Hospedagem:AbrirNavegador", !emDesenvolvimento);

// o banco fica na pasta do usuário tanto no .exe quanto no dotnet run
Directory.CreateDirectory(pastaDoUsuario);
var textoConexao = Environment.GetEnvironmentVariable("ConnectionStrings__Padrao");
if (string.IsNullOrWhiteSpace(textoConexao))
{
    textoConexao = new Microsoft.Data.Sqlite.SqliteConnectionStringBuilder
    {
        DataSource = Path.Combine(pastaDoUsuario, "dieta.db"),
    }.ToString();
}

// nome da aplicação e chaves fixos, para o login valer em qualquer cópia do programa
builder.Services.AddDataProtection()
    .SetApplicationName("DoceControle")
    .PersistKeysToFileSystem(new DirectoryInfo(Path.Combine(pastaDoUsuario, "chaves")));

// sem endereço definido, usa a primeira porta livre a partir da 5187
if (string.IsNullOrWhiteSpace(config["urls"]))
    builder.WebHost.UseUrls($"http://localhost:{PortaLivre(5187)}");

builder.Services.AddDbContext<BancoDeDados>(o => o.UseSqlite(textoConexao));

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
    });
builder.Services.AddAuthorization();

// Freia tentativas repetidas de login e de cadastro vindas do mesmo endereço.
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddPolicy("entrada", http => RateLimitPartition.GetFixedWindowLimiter(
        http.Connection.RemoteIpAddress?.ToString() ?? "desconhecido",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(1) }));
});

var app = builder.Build();

if (ativarGroq && !await AtivarGroq.TestarAsync(app.Services.GetRequiredService<IServicoIA>()))
{
    Console.WriteLine("  Confira a chave ou a cota. Abra Iniciar-TatuFit.cmd de novo e deixe o campo vazio para iniciar sem IA.");
    Environment.ExitCode = 1;
    return;
}

using (var escopo = app.Services.CreateScope())
{
    var db = escopo.ServiceProvider.GetRequiredService<BancoDeDados>();
    await CargaInicial.PrepararAsync(db, Path.Combine(AppContext.BaseDirectory, "Dados", "alimentos.json"));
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
        Console.WriteLine($"  Seus dados ficam em: {pastaDoUsuario}");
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
