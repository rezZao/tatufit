using System.Net.Mail;
using System.Security.Claims;
using DoceControle.Api.Dados;
using DoceControle.Api.Dominio;
using DoceControle.Api.Servicos;
using DoceControle.Api.Servicos.IA;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using MongoDB.Driver;

namespace DoceControle.Api.Endpoints;

public static class Sessao
{
    public static int UsuarioId(this ClaimsPrincipal principal) =>
        int.Parse(principal.FindFirstValue(ClaimTypes.NameIdentifier)!);

    public static Task EntrarAsync(HttpContext http, Usuario usuario)
    {
        var identidade = new ClaimsIdentity(
            [new Claim(ClaimTypes.NameIdentifier, usuario.Id.ToString())],
            CookieAuthenticationDefaults.AuthenticationScheme);
        return http.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, new ClaimsPrincipal(identidade));
    }

    // premium sem limite, a menos que IA:LimiteDiarioPremium defina um teto
    public static int? LimiteDiarioIA(IConfiguration config, Plano plano)
    {
        if (plano != Plano.Premium) return config.GetValue("IA:LimiteDiarioGratuito", 5);
        var teto = config.GetValue<int?>("IA:LimiteDiarioPremium");
        return teto is > 0 ? teto : null;
    }
}

public static class EndpointsConta
{
    public static void MapConta(this RouteGroupBuilder api)
    {
        var g = api.MapGroup("/conta");
        g.MapPost("/cadastro", Cadastrar).AllowAnonymous().RequireRateLimiting("entrada");
        g.MapPost("/entrar", Entrar).AllowAnonymous().RequireRateLimiting("entrada");
        g.MapPost("/sair", Sair).AllowAnonymous();
        g.MapGet("", Obter);
        g.MapPut("/consentimento-ia", MudarConsentimentoIA);
        g.MapPost("/excluir", Excluir);

        var assinatura = api.MapGroup("/assinatura");
        assinatura.MapPost("/assinar", Assinar);
        assinatura.MapPost("/cancelar", Cancelar);
    }

    private static async Task<IResult> Cadastrar(
        CadastroReq req, BancoDeDados db, IPasswordHasher<Usuario> hasher, HttpContext http)
    {
        var nome = req.Nome?.Trim() ?? "";
        var email = req.Email?.Trim().ToLowerInvariant() ?? "";
        var senha = req.Senha ?? "";

        if (!req.ConsentimentoDadosSaude)
            return Erro.Invalido(
                "Para criar a conta é preciso consentir com o tratamento dos seus dados de saúde.", "sem_consentimento");
        if (nome.Length is < 2 or > 80) return Erro.Invalido("Informe o seu nome.");
        if (email.Length > 160 || !MailAddress.TryCreate(email, out _) || !email.Contains('.'))
            return Erro.Invalido("Informe um e-mail válido.");
        if (senha.Length is < 8 or > 128) return Erro.Invalido("A senha precisa ter pelo menos 8 caracteres.");
        if (await db.Usuarios.Find(u => u.Email == email).AnyAsync())
            return Erro.Status(409, "Já existe uma conta com este e-mail.", "email_em_uso");

        if (req.ConsentimentoIA && req.ProvedorIA != "Groq")
            return Erro.Invalido("Atualize a página e confira o consentimento da GroqCloud.");
        var agora = DateTime.Now;
        var usuario = new Usuario
        {
            Nome = nome,
            Email = email,
            ConsentimentoEm = agora,
            ConsentimentoGroqEm = req.ConsentimentoIA ? agora : null,
            CriadoEm = agora,
        };
        usuario.SenhaHash = hasher.HashPassword(usuario, senha);
        usuario.Id = await db.ProximoIdAsync(db.Usuarios);
        try
        {
            await db.Usuarios.InsertOneAsync(usuario);
        }
        catch (MongoWriteException ex) when (BancoDeDados.ChaveDuplicada(ex))
        {
            // Dois cadastros simultâneos com o mesmo e-mail: o índice único decide.
            return Erro.Status(409, "Já existe uma conta com este e-mail.", "email_em_uso");
        }

        await Sessao.EntrarAsync(http, usuario);
        return Results.Ok();
    }

    // Hash de uma senha aleatória: um e-mail sem conta leva o mesmo tempo de conferência que um com conta.
    private static string? hashFicticio;

    private static async Task<IResult> Entrar(
        EntrarReq req, BancoDeDados db, IPasswordHasher<Usuario> hasher, ProtecaoLogin protecao, HttpContext http)
    {
        var email = req.Email?.Trim().ToLowerInvariant() ?? "";
        if (protecao.Bloqueado(email)) return protecao.Recusa();
        var usuario = await db.Usuarios.Find(u => u.Email == email).FirstOrDefaultAsync();

        hashFicticio ??= hasher.HashPassword(new Usuario(), Guid.NewGuid().ToString("N"));
        var confere = hasher.VerifyHashedPassword(
            usuario ?? new Usuario(), usuario?.SenhaHash ?? hashFicticio, req.Senha ?? "") != PasswordVerificationResult.Failed;
        if (usuario is null || !confere)
        {
            protecao.RegistrarFalha(email);
            return Erro.Status(401, "E-mail ou senha incorretos.", "credenciais");
        }

        protecao.Limpar(email);
        await Sessao.EntrarAsync(http, usuario);
        return Results.Ok();
    }

    private static Task Sair(HttpContext http) =>
        http.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);

    private static async Task<IResult> Obter(
        ClaimsPrincipal principal, BancoDeDados db, IServicoIA ia, IProvedorPagamento pagamento,
        IConfiguration config, HttpContext http)
    {
        var id = principal.UsuarioId();
        var usuario = await db.Usuarios.Find(u => u.Id == id).FirstOrDefaultAsync();
        if (usuario is null)
        {
            await http.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            return Results.Unauthorized();
        }

        var hoje = Formatos.Hoje();
        var usos = await db.UsosIA.Find(x => x.UsuarioId == id && x.Data == hoje)
            .Project(x => x.Quantidade).FirstOrDefaultAsync();

        return Results.Ok(new ContaDto(
            usuario.Nome, usuario.Email, usuario.Plano, usuario.ConsentimentoEm,
            await db.PlanosAlimentares.Find(p => p.UsuarioId == id).AnyAsync(),
            new IaEstadoDto(
                ia.Configurada, usuario.ConsentimentoGroqEm is not null,
                Sessao.LimiteDiarioIA(config, usuario.Plano), usos,
                usuario.Plano == Plano.Premium),
            pagamento.Simulado,
            config.GetValue("Sessao:MinutosInatividade", 60)));
    }

    private static async Task<IResult> MudarConsentimentoIA(
        ConsentimentoIAReq req, ClaimsPrincipal principal, BancoDeDados db)
    {
        var id = principal.UsuarioId();
        var usuario = await db.Usuarios.Find(u => u.Id == id).FirstAsync();
        if (req.Consentir && req.ProvedorIA != "Groq")
            return Erro.Invalido("Atualize a página e confira o consentimento da GroqCloud.");
        var consentimento = req.Consentir ? usuario.ConsentimentoGroqEm ?? DateTime.Now : (DateTime?)null;
        await db.Usuarios.UpdateOneAsync(u => u.Id == id,
            Builders<Usuario>.Update.Set(u => u.ConsentimentoGroqEm, consentimento));

        if (!req.Consentir)
        {
            // Sem consentimento, sugestões ainda não confirmadas deixam de ser guardadas.
            await db.SugestoesIA.DeleteManyAsync(s => s.UsuarioId == id && !s.Confirmada);
        }
        return Results.Ok();
    }

    private static async Task<IResult> Excluir(
        ExcluirContaReq req, ClaimsPrincipal principal, BancoDeDados db, IPasswordHasher<Usuario> hasher,
        IProvedorPagamento pagamento, ProtecaoLogin protecao, ContasAtivas contas, HttpContext http, CancellationToken ct)
    {
        var id = principal.UsuarioId();
        var usuario = await db.Usuarios.Find(u => u.Id == id).FirstAsync(ct);
        // A confirmação por senha conta como tentativa de acesso: uma sessão roubada não serve para descobrir a senha.
        if (protecao.Bloqueado(usuario.Email)) return protecao.Recusa();
        if (hasher.VerifyHashedPassword(usuario, usuario.SenhaHash, req.Senha ?? "") == PasswordVerificationResult.Failed)
        {
            protecao.RegistrarFalha(usuario.Email);
            return Erro.Status(403, "Senha incorreta.", "credenciais");
        }

        if (usuario.Plano == Plano.Premium) await pagamento.CancelarAsync(usuario, ct);
        // Sem exclusão em cascata no MongoDB: remove cada coleção da conta e, por último, o usuário.
        await db.Refeicoes.DeleteManyAsync(r => r.UsuarioId == id, ct);
        await db.Treinos.DeleteManyAsync(t => t.UsuarioId == id, ct);
        await db.SessoesTreino.DeleteManyAsync(s => s.UsuarioId == id, ct);
        await db.Fichas.DeleteManyAsync(f => f.UsuarioId == id, ct);
        await db.PlanosAlimentares.DeleteManyAsync(p => p.UsuarioId == id, ct);
        await db.SugestoesIA.DeleteManyAsync(s => s.UsuarioId == id, ct);
        await db.UsosIA.DeleteManyAsync(x => x.UsuarioId == id, ct);
        await db.Alimentos.DeleteManyAsync(a => a.UsuarioId == id, ct);
        await db.Usuarios.DeleteOneAsync(u => u.Id == id, ct);
        contas.Esquecer(id);
        await http.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return Results.Ok();
    }

    private static async Task<IResult> Assinar(
        ClaimsPrincipal principal, BancoDeDados db, IProvedorPagamento pagamento, CancellationToken ct)
    {
        var id = principal.UsuarioId();
        var usuario = await db.Usuarios.Find(u => u.Id == id).FirstAsync(ct);
        if (usuario.Plano == Plano.Premium) return Results.Ok();

        if (!await pagamento.AssinarAsync(usuario, ct))
            return Erro.Status(402, "O provedor de pagamento não confirmou a assinatura.", "pagamento");

        await db.Usuarios.UpdateOneAsync(u => u.Id == id, Builders<Usuario>.Update.Set(u => u.Plano, Plano.Premium), cancellationToken: ct);
        return Results.Ok();
    }

    private static async Task<IResult> Cancelar(
        ClaimsPrincipal principal, BancoDeDados db, IProvedorPagamento pagamento, CancellationToken ct)
    {
        var id = principal.UsuarioId();
        var usuario = await db.Usuarios.Find(u => u.Id == id).FirstAsync(ct);
        if (usuario.Plano == Plano.Premium) await pagamento.CancelarAsync(usuario, ct);
        await db.Usuarios.UpdateOneAsync(u => u.Id == id, Builders<Usuario>.Update.Set(u => u.Plano, Plano.Gratuito), cancellationToken: ct);
        return Results.Ok();
    }
}
