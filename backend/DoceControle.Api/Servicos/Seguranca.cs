using DoceControle.Api.Dados;
using Microsoft.Extensions.Caching.Memory;
using MongoDB.Driver;

namespace DoceControle.Api.Servicos;

// Proteções técnicas da API e do site servido por ela. Não mudam regras de negócio.
// A Vercel repete os mesmos cabeçalhos em frontend/vercel.json; mantenha os dois iguais.
public static class Seguranca
{
    // O único quadro externo permitido é o player opcional do YouTube em modo de privacidade avançada.
    public const string PoliticaConteudo =
        "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; img-src 'self' data: blob:; " +
        "font-src 'self'; connect-src 'self'; worker-src 'self' blob:; manifest-src 'self'; media-src 'self'; " +
        "frame-src https://www.youtube-nocookie.com/embed/; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'";

    public const string PoliticaPermissoes =
        "camera=(self), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), " +
        "magnetometer=(), gyroscope=(), accelerometer=(), browsing-topics=()";

    // Requisições maiores são recusadas com 413. Fotos e páginas do plano chegam reduzidas pelo navegador (até 4 MB).
    public const long MaxBytesRequisicao = 10 * 1024 * 1024;

    public static IApplicationBuilder UseCabecalhosSeguranca(this IApplicationBuilder app) =>
        app.Use(async (http, proximo) =>
        {
            http.Response.OnStarting(() =>
            {
                var h = http.Response.Headers;
                h.XContentTypeOptions = "nosniff";
                h.XFrameOptions = "DENY";
                h.ContentSecurityPolicy = PoliticaConteudo;
                h["Referrer-Policy"] = "same-origin";
                h["Permissions-Policy"] = PoliticaPermissoes;
                h["Cross-Origin-Opener-Policy"] = "same-origin";
                h["Cross-Origin-Resource-Policy"] = "same-origin";
                // Dados de saúde não ficam no cache do navegador nem de intermediários.
                if (http.Request.Path.StartsWithSegments("/api"))
                {
                    h.CacheControl = "no-store";
                    h.Pragma = "no-cache";
                }
                return Task.CompletedTask;
            });
            await proximo(http);
        });

    // Defesa extra contra CSRF, além do cookie SameSite=Strict: o navegador informa de onde veio o pedido.
    // Pedidos que alteram dados vindos de outro site são recusados. Clientes sem o cabeçalho (testes, curl) seguem.
    public static IApplicationBuilder UseProtecaoOrigem(this IApplicationBuilder app) =>
        app.Use(async (http, proximo) =>
        {
            var metodo = http.Request.Method;
            var alteraDados = !(HttpMethods.IsGet(metodo) || HttpMethods.IsHead(metodo) || HttpMethods.IsOptions(metodo));
            var origem = http.Request.Headers["Sec-Fetch-Site"].ToString();
            if (alteraDados && http.Request.Path.StartsWithSegments("/api") && origem is "cross-site" or "same-site")
            {
                await Erro.Status(403, "Pedido recusado: ele não veio do próprio TatuFit.", "origem_invalida").ExecuteAsync(http);
                return;
            }
            await proximo(http);
        });
}

// Cada pedido confere a versão da sessão da conta. Sair, trocar a senha ou excluir a conta derruba o login
// de todos os aparelhos, e o cookie de uma conta excluída não grava dados órfãos.
// A versão fica guardada por dois minutos; a mudança feita neste servidor vale na hora.
public sealed class ContasAtivas(BancoDeDados db)
{
    private static readonly TimeSpan Validade = TimeSpan.FromMinutes(2);
    private readonly MemoryCache versoes = new(new MemoryCacheOptions { SizeLimit = 50_000 });

    // Nulo quando a conta não existe mais.
    public async Task<int?> VersaoSessaoAsync(int id, CancellationToken ct)
    {
        if (versoes.TryGetValue(id, out int versao)) return versao;
        var usuario = await db.Usuarios.Find(u => u.Id == id).FirstOrDefaultAsync(ct);
        if (usuario is null) return null;
        versoes.Set(id, usuario.VersaoSessao, new MemoryCacheEntryOptions { Size = 1, AbsoluteExpirationRelativeToNow = Validade });
        return usuario.VersaoSessao;
    }

    public void Esquecer(int id) => versoes.Remove(id);
}

// Freia tentativas de senha por e-mail, inclusive de e-mails sem conta, para não revelar quais existem.
// Complementa o limite por endereço IP, que pode ser contornado trocando de endereço.
public sealed class ProtecaoLogin(IConfiguration config)
{
    private sealed class Registro
    {
        public int Falhas;
        public DateTimeOffset? BloqueadoAte;
    }

    // Até 50 mil e-mails acompanhados ao mesmo tempo; cada registro expira sozinho.
    private readonly MemoryCache registros = new(new MemoryCacheOptions { SizeLimit = 50_000 });

    public int Limite => Math.Max(1, config.GetValue("Seguranca:TentativasLogin", 8));
    public int MinutosBloqueio => Math.Max(1, config.GetValue("Seguranca:MinutosBloqueioLogin", 15));

    private static string Chave(string email) => email.Trim().ToLowerInvariant();

    public bool Bloqueado(string email) =>
        registros.TryGetValue(Chave(email), out Registro? r) && r!.BloqueadoAte > DateTimeOffset.UtcNow;

    public void RegistrarFalha(string email)
    {
        var chave = Chave(email);
        var janela = TimeSpan.FromMinutes(MinutosBloqueio);
        var registro = registros.GetOrCreate(chave, e =>
        {
            e.Size = 1;
            e.AbsoluteExpirationRelativeToNow = janela;
            return new Registro();
        })!;
        if (Interlocked.Increment(ref registro.Falhas) < Limite) return;

        // Atingiu o limite: bloqueia pela janela inteira a partir de agora.
        registro.BloqueadoAte = DateTimeOffset.UtcNow + janela;
        registros.Set(chave, registro, new MemoryCacheEntryOptions { Size = 1, AbsoluteExpirationRelativeToNow = janela });
    }

    public void Limpar(string email) => registros.Remove(Chave(email));

    public IResult Recusa() => Erro.Status(429,
        $"Muitas tentativas de acesso com este e-mail. Aguarde {MinutosBloqueio} minutos e tente de novo.", "login_bloqueado");
}
