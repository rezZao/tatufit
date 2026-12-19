using System.Security.Claims;
using System.Text.Json;
using DoceControle.Api.Dados;
using DoceControle.Api.Dominio;
using DoceControle.Api.Servicos;
using DoceControle.Api.Servicos.IA;
using MongoDB.Driver;

namespace DoceControle.Api.Endpoints;

public static partial class EndpointsIA
{
    // Mesmo formato das sugestões anteriores. A conversa e as imagens não entram no banco.
    private record ItemRegistrado(string Descricao, double QuantidadeG, int? AlimentoId, string? AlimentoNovo);

    private static ItemRegistrado ParaRegistro(ItemSugeridoDto i) =>
        new(i.Descricao, i.QuantidadeG, i.Alimento?.Id, i.Proposta?.Nome);

    private static IResult SugestaoInvalida() =>
        Erro.Status(409, "Esta estimativa mudou ou não está mais disponível. Descarte a sugestão para recomeçar.", "sugestao_invalida");

    private static async Task<bool> AtualizarPendente(BancoDeDados db, SugestaoIA atual, IEnumerable<ItemRegistrado> itens)
    {
        var resultado = await db.SugestoesIA.UpdateOneAsync(
            s => s.Id == atual.Id && s.UsuarioId == atual.UsuarioId && !s.Confirmada && s.ItensJson == atual.ItensJson,
            Builders<SugestaoIA>.Update.Set(s => s.ItensJson, JsonSerializer.Serialize(itens)));
        return resultado.MatchedCount == 1;
    }

    private static async Task<IResult> ResponderSugestao(int id, RespostaSugestaoReq req, ClaimsPrincipal principal,
        BancoDeDados db, IServicoIA ia, IConfiguration config, CancellationToken ct)
    {
        var texto = req.Descricao?.Trim() ?? "";
        if (texto.Length > MaxCaracteresDescricao || (texto.Length < 2 && req.ImagemBase64 is null))
            return Erro.Invalido("Envie uma foto ou uma mensagem de 2 a 600 caracteres.");
        byte[]? foto = null;
        if (req.ImagemBase64 is not null && !TentarLerFoto(req.ImagemBase64, out foto, out var erro)) return erro!;

        var uid = principal.UsuarioId();
        var atual = await db.SugestoesIA.Find(s => s.Id == id && s.UsuarioId == uid && !s.Confirmada).FirstOrDefaultAsync(ct);
        if (atual is null) return SugestaoInvalida();
        var registro = JsonSerializer.Deserialize<List<ItemRegistrado>>(atual.ItensJson)!;
        // Itens já adicionados à refeição ficam fora do contexto e das mudanças.
        if (req.Inicio < 0 || req.Quantidade is < 1 or > 40 || registro.Count - req.Inicio != req.Quantidade)
            return SugestaoInvalida();
        var rascunho = registro.Skip(req.Inicio).ToList();

        var (uso, negado) = await AutorizarAsync(principal, db, ia, config, foto is not null, ct);
        if (negado is not null) return negado;
        var (revisao, falha) = await ChamarIAAsync(db, uso!, async () =>
        {
            var alimentos = await AlimentosDoUsuarioAsync(db, uid, ct);
            var porId = alimentos.ToDictionary(a => a.Id);
            var contexto = rascunho.Select((i, n) => new ItemContexto(n + 1,
                i.AlimentoId is { } codigo && porId.TryGetValue(codigo, out var a) ? a.Nome : i.AlimentoNovo ?? i.Descricao,
                i.QuantidadeG)).ToList();
            var resposta = await ia.RevisarAsync(texto, foto, contexto, alimentos, ct);
            return AplicarMudancas(rascunho, resposta.Itens, alimentos, uso!.Restantes);
        }, Falha);
        if (falha is not null) return falha;

        if (revisao!.Alterada && !await AtualizarPendente(db, atual, registro.Take(req.Inicio).Concat(rascunho)))
            return SugestaoInvalida();
        return Results.Ok(revisao);
    }

    private static RevisaoDto AplicarMudancas(List<ItemRegistrado> rascunho, List<ItemIdentificado> mudancas,
        List<Alimento> alimentos, int? restantes)
    {
        // Os números se referem à lista antes de qualquer remoção. Itens intocados conservam a proposta local.
        var porNome = alimentos.GroupBy(a => a.NomeBusca).ToDictionary(g => g.Key, g => g.First());
        var posicoes = new HashSet<int>();
        var itens = rascunho.Select((i, n) => new ItemRevistoDto(n + 1, i.QuantidadeG, null)).ToList();
        static IAIndisponivelException Invalida() =>
            new("Não foi possível aplicar a correção. Tente indicar o alimento pelo número.");

        foreach (var m in mudancas)
        {
            if (m.Numero is not int numero || !double.IsFinite(m.QuantidadeG)) throw Invalida();
            if (m.Acao == "adicionar")
            {
                if (numero != 0) throw Invalida();
            }
            else if (numero < 1 || numero > rascunho.Count || !posicoes.Add(numero)) throw Invalida();

            if (m.Acao == "remover") continue;
            if (m.Acao == "quantidade")
            {
                if (m.QuantidadeG is <= 0 or > 5000) throw Invalida();
                itens[numero - 1] = new(numero, m.QuantidadeG, null);
                continue;
            }
            if (m.Acao is not ("trocar" or "adicionar") || string.IsNullOrWhiteSpace(m.Descricao)) throw Invalida();
            var novo = ConverterItem(m, porNome);
            var item = new ItemRevistoDto(null, novo.QuantidadeG, novo);
            if (numero == 0) itens.Add(item);
            else itens[numero - 1] = item;
        }
        foreach (var remocao in mudancas.Where(m => m.Acao == "remover").OrderByDescending(m => m.Numero))
            itens.RemoveAt(remocao.Numero!.Value - 1);
        if (itens.Count > 40) throw Invalida();
        var atualizados = itens.Select(i => i.Novo is { } novo ? ParaRegistro(novo)
            : rascunho[i.PosicaoAnterior!.Value - 1] with { QuantidadeG = i.QuantidadeG }).ToList();
        rascunho.Clear();
        rascunho.AddRange(atualizados);
        return new(itens, mudancas.Count > 0, restantes);
    }
}
