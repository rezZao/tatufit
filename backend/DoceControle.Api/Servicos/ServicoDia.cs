using System.Text.Json;
using System.Globalization;
using DoceControle.Api.Dados;
using DoceControle.Api.Dominio;
using MongoDB.Driver;

namespace DoceControle.Api.Servicos;

public static class Formatos
{
    public static string Hora(TimeOnly h) => h.ToString("HH:mm", CultureInfo.InvariantCulture);
    public static string Data(DateOnly d) => d.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    public static bool LerHora(string? texto, out TimeOnly hora) =>
        TimeOnly.TryParseExact(texto, "HH:mm", CultureInfo.InvariantCulture, DateTimeStyles.None, out hora);

    public static bool LerData(string? texto, out DateOnly data) =>
        DateOnly.TryParseExact(texto, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out data);

    public static DateOnly Hoje() => DateOnly.FromDateTime(DateTime.Now);
}

public static class Conversoes
{
    public static TreinoDto ParaDto(this Treino t) =>
        new(t.Id, t.DataHora, t.Atividade, t.Intensidade, t.Minutos, t.PesoKg, t.CaloriasAtivas,
            t.ExecucaoJson is null ? null : JsonSerializer.Deserialize<Execucao>(t.ExecucaoJson));

    public static AlimentoDto ParaDto(this Alimento a) => new(
        a.Id, a.Nome, a.Categoria, a.CarboPor100g, a.ProteinaPor100g, a.GorduraPor100g, a.PorcaoPadraoG, a.PorcaoDescricao,
        a.Origem, a.CodigoBarras, a.UsuarioId is not null, Regras.Arredondar(a.CaloriasPor100g), a.FibraPor100g);

    public static MetaDto ParaDto(this MetaDeRefeicao m, bool temLimite) =>
        new(m.Nome, Formatos.Hora(m.Horario), temLimite ? m.LimiteCarbo : null, m.MetaProteina);

    public static PlanoAlimentarDto ParaDto(this PlanoAlimentar p) => new(
        p.Id, Formatos.Data(p.VigenteDesde), p.LimiteCarboDia > 0 ? p.LimiteCarboDia : null, p.MetaCaloriasDia, p.PercentualTreino,
        p.MetaProteinaDia, p.DivisaoPersonalizada,
        p.Metas.OrderBy(m => m.Ordem).Select(m => m.ParaDto(p.LimiteCarboDia > 0)).ToList(), p.MetaGorduraDia, p.MetaFibraDia, p.MetaPerda);

    public static RegistroRefeicaoDto ParaDto(this RegistroRefeicao r) => new(
        r.Id, r.DataHora, r.Refeicao, Regras.Arredondar(r.TotalCarbo()), Regras.Arredondar(r.TotalProteina()),
        Regras.Arredondar(r.TotalGordura()),
        r.Itens.Select(i => new ItemDto(
            i.AlimentoId, i.Alimento.Nome, i.QuantidadeG,
            Regras.Arredondar(i.Carbo()), Regras.Arredondar(i.Proteina()), Regras.Arredondar(i.Gordura()),
            i.SugestaoIAId is not null, Regras.Arredondar(i.Calorias()),
            i.Fibra() is { } fibra ? Regras.Arredondar(fibra) : null)).ToList(),
        Regras.Arredondar(r.TotalCalorias()), Regras.Arredondar(r.TotalFibra()), r.FibraIncompleta());

    public static bool MesmoNome(string a, string b) =>
        string.Equals(Regras.Normalizar(a), Regras.Normalizar(b), StringComparison.Ordinal);
}

public class ServicoDia(BancoDeDados db)
{
    public static PlanoAlimentar? Vigente(IEnumerable<PlanoAlimentar> planos, DateOnly data) =>
        planos
            .Where(p => p.VigenteDesde <= data)
            .OrderByDescending(p => p.VigenteDesde)
            .ThenByDescending(p => p.Id)
            .FirstOrDefault();

    public async Task<List<PlanoAlimentar>> PlanosAlimentaresAsync(int usuarioId) =>
        await db.PlanosAlimentares.Find(p => p.UsuarioId == usuarioId).ToListAsync();

    public async Task<PlanoAlimentar?> VigenteAsync(int usuarioId, DateOnly data) =>
        Vigente(await PlanosAlimentaresAsync(usuarioId), data);

    private async Task<List<RegistroRefeicao>> RefeicoesAsync(int usuarioId, DateOnly de, DateOnly ate)
    {
        var inicio = de.ToDateTime(TimeOnly.MinValue);
        var fim = ate.AddDays(1).ToDateTime(TimeOnly.MinValue);
        var registros = await db.Refeicoes
            .Find(r => r.UsuarioId == usuarioId && r.DataHora >= inicio && r.DataHora < fim)
            .SortBy(r => r.DataHora).ThenBy(r => r.Id).ToListAsync();
        await db.CompletarItensAsync(registros);
        return registros;
    }

    private async Task<List<Treino>> TreinosAsync(int usuarioId, DateOnly de, DateOnly ate)
    {
        var inicio = de.ToDateTime(TimeOnly.MinValue);
        var fim = ate.AddDays(1).ToDateTime(TimeOnly.MinValue);
        return await db.Treinos
            .Find(t => t.UsuarioId == usuarioId && t.DataHora >= inicio && t.DataHora < fim)
            .SortBy(t => t.DataHora).ThenBy(t => t.Id).ToListAsync();
    }

    public async Task<DiaDto> MontarDiaAsync(int usuarioId, DateOnly data)
    {
        var plano = await VigenteAsync(usuarioId, data);
        var registros = await RefeicoesAsync(usuarioId, data, data);

        var treinos = (await TreinosAsync(usuarioId, data, data)).Select(t => t.ParaDto()).ToList();
        var (ajuste, final) = Regras.AjustarMeta(plano?.MetaCaloriasDia, plano?.PercentualTreino, treinos.Sum(t => t.CaloriasAtivas));
        var calorias = Regras.Arredondar(registros.Sum(r => r.TotalCalorias()));
        var carbo = registros.Sum(r => r.TotalCarbo());
        var proteina = registros.Sum(r => r.TotalProteina());
        var gordura = registros.Sum(r => r.TotalGordura());

        var fibra = Regras.Arredondar(registros.Sum(r => r.TotalFibra()));
        var parcial = registros.Any(r => r.FibraIncompleta());
        if (plano is null)
        {
            return new DiaDto(
                Formatos.Data(data), null, Regras.Arredondar(carbo), null, null, false,
                Regras.Arredondar(proteina), null, Regras.Arredondar(gordura), [], registros.Select(r => r.ParaDto()).ToList(),
                Textos.NaoSubstituiOrientacao, calorias, null, 0, treinos, null, null, fibra, parcial);
        }

        var temLimite = plano.LimiteCarboDia > 0;
        var baseExemplos = !temLimite ? [] : await db.Alimentos.Find(a => a.Tipos != "").SortBy(a => a.Ordem).ThenBy(a => a.Id).ToListAsync();
        var metas = plano.Metas.OrderBy(m => m.Ordem).ToList();

        var refeicoes = metas.Select(meta =>
        {
            var daRefeicao = registros.Where(r => Conversoes.MesmoNome(r.Refeicao, meta.Nome)).ToList();
            var consumido = daRefeicao.Sum(r => r.TotalCarbo());
            var restante = meta.LimiteCarbo - consumido;
            return new RefeicaoDoDiaDto(
                meta.Nome, Formatos.Hora(meta.Horario), temLimite ? meta.LimiteCarbo : null, meta.MetaProteina,
                Regras.Arredondar(consumido), Regras.Arredondar(daRefeicao.Sum(r => r.TotalProteina())),
                Regras.Arredondar(daRefeicao.Sum(r => r.TotalGordura())),
                temLimite ? Regras.Arredondar(restante) : null, temLimite && Regras.Arredondar(consumido) > meta.LimiteCarbo,
                daRefeicao.Select(r => r.ParaDto()).ToList(),
                temLimite ? Regras.PorcoesDeExemplo(baseExemplos, meta.Nome, restante) : [],
                Regras.Arredondar(daRefeicao.Sum(r => r.TotalCalorias())),
                Regras.Arredondar(daRefeicao.Sum(r => r.TotalFibra())), daRefeicao.Any(r => r.FibraIncompleta()));
        }).ToList();

        var outros = registros
            .Where(r => !metas.Any(m => Conversoes.MesmoNome(r.Refeicao, m.Nome)))
            .Select(r => r.ParaDto()).ToList();

        return new DiaDto(
            Formatos.Data(data), plano.ParaDto(),
            Regras.Arredondar(carbo), temLimite ? plano.LimiteCarboDia : null,
            temLimite ? Regras.Arredondar(plano.LimiteCarboDia - carbo) : null,
            temLimite && Regras.Arredondar(carbo) > plano.LimiteCarboDia,
            Regras.Arredondar(proteina), plano.MetaProteinaDia, Regras.Arredondar(gordura),
            refeicoes, outros, Textos.NaoSubstituiOrientacao, calorias, final, ajuste, treinos,
            plano.MetaGorduraDia, plano.MetaFibraDia, fibra, parcial);
    }

    public async Task<List<string>> AvisosDeLimiteAsync(int usuarioId, RegistroRefeicao registro)
    {
        var dia = await MontarDiaAsync(usuarioId, DateOnly.FromDateTime(registro.DataHora));
        var avisos = new List<string>();
        if (dia.PlanoAlimentar is null) return avisos;

        var refeicao = dia.Refeicoes.FirstOrDefault(r => Conversoes.MesmoNome(r.Nome, registro.Refeicao));
        if (refeicao is { LimiteUltrapassado: true })
        {
            avisos.Add($"O limite de carboidratos de \"{refeicao.Nome}\" foi ultrapassado " +
                       $"({refeicao.CarboConsumido:0.#} g de {refeicao.LimiteCarbo:0.#} g).");
        }
        if (dia.LimiteUltrapassado)
        {
            avisos.Add($"O limite diário de carboidratos foi ultrapassado " +
                       $"({dia.CarboConsumido:0.#} g de {dia.CarboLimite:0.#} g).");
        }
        return avisos;
    }

    public async Task<List<DiaHistoricoDto>> HistoricoAsync(int usuarioId, DateOnly de, DateOnly ate)
    {
        var planos = await PlanosAlimentaresAsync(usuarioId);
        var refeicoes = (await RefeicoesAsync(usuarioId, de, ate)).ToLookup(r => DateOnly.FromDateTime(r.DataHora));

        var treinos = (await TreinosAsync(usuarioId, de, ate)).ToLookup(t => DateOnly.FromDateTime(t.DataHora));
        var dias = new List<DiaHistoricoDto>();
        for (var dia = de; dia <= ate; dia = dia.AddDays(1))
        {
            var vigente = Vigente(planos, dia);
            var carbo = Regras.Arredondar(refeicoes[dia].Sum(r => r.TotalCarbo()));

            var (ajuste, final) = Regras.AjustarMeta(vigente?.MetaCaloriasDia, vigente?.PercentualTreino, treinos[dia].Sum(t => t.CaloriasAtivas));
            dias.Add(new DiaHistoricoDto(
                Formatos.Data(dia), carbo, vigente?.LimiteCarboDia > 0 ? vigente.LimiteCarboDia : null,
                vigente?.LimiteCarboDia > 0 && carbo > vigente.LimiteCarboDia,
                Regras.Arredondar(refeicoes[dia].Sum(r => r.TotalProteina())), vigente?.MetaProteinaDia,
                Regras.Arredondar(refeicoes[dia].Sum(r => r.TotalGordura())),
                refeicoes[dia].Count(), Regras.Arredondar(refeicoes[dia].Sum(r => r.TotalCalorias())), final, ajuste,
                vigente?.MetaGorduraDia, vigente?.MetaFibraDia,
                Regras.Arredondar(refeicoes[dia].Sum(r => r.TotalFibra())), refeicoes[dia].Any(r => r.FibraIncompleta())));
        }
        return dias;
    }

    public async Task<RelatorioDto> RelatorioAsync(Usuario usuario, DateOnly de, DateOnly ate)
    {
        var planos = await PlanosAlimentaresAsync(usuario.Id);
        var dias = await HistoricoAsync(usuario.Id, de, ate);

        return new RelatorioDto(
            usuario.Nome, Formatos.Data(de), Formatos.Data(ate), Vigente(planos, ate)?.ParaDto(), dias,
            Textos.NaoSubstituiOrientacao);
    }
}
