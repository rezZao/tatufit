using System.Globalization;
using System.Xml.Linq;
using DoceControle.Api.Dominio;
using Microsoft.Data.Sqlite;
using MongoDB.Driver;

namespace DoceControle.Api.Dados;

// Cópia única do banco SQLite da versão anterior para o MongoDB.
// O arquivo SQLite é aberto só para leitura e continua no lugar como backup.
public static class ImportadorSqlite
{
    public sealed record Resumo(IReadOnlyDictionary<string, long> Copiados, int Chaves);

    public static async Task<Resumo> ImportarAsync(BancoDeDados db, string caminhoSqlite, string? pastaChaves)
    {
        if (!File.Exists(caminhoSqlite))
            throw new InvalidOperationException($"Não encontrei o banco SQLite em {caminhoSqlite}.");
        // Evita duplicar ou misturar contas. Só a carga inicial de alimentos pode existir antes.
        if (await db.Usuarios.Find(FilterDefinition<Usuario>.Empty).AnyAsync())
            throw new InvalidOperationException("O MongoDB já tem contas. A importação só roda num banco sem contas.");

        await using var conexao = new SqliteConnection(new SqliteConnectionStringBuilder
        {
            DataSource = caminhoSqlite, Mode = SqliteOpenMode.ReadOnly,
        }.ToString());
        await conexao.OpenAsync();

        // Lê tudo antes de gravar: um SQLite incompleto não deixa o MongoDB pela metade.
        var usuarios = await LerAsync(conexao, "Usuarios", l => new Usuario
        {
            Id = l.Int("Id"), Nome = l.Texto("Nome"), Email = l.Texto("Email"), SenhaHash = l.Texto("SenhaHash"),
            ConsentimentoEm = l.DataHora("ConsentimentoEm"), ConsentimentoGroqEm = l.DataHoraOuNulo("ConsentimentoGroqEm"),
            Plano = (Plano)l.Int("Plano"), CriadoEm = l.DataHora("CriadoEm"),
        });
        var metas = (await LerAsync(conexao, "MetasDeRefeicao", l => new MetaDeRefeicao
        {
            Id = l.Int("Id"), PlanoAlimentarId = l.Int("PlanoAlimentarId"), Nome = l.Texto("Nome"),
            Horario = TimeOnly.Parse(l.Texto("Horario"), CultureInfo.InvariantCulture),
            LimiteCarbo = l.Real("LimiteCarbo"), MetaProteina = l.RealOuNulo("MetaProteina"), Ordem = l.Int("Ordem"),
        })).ToLookup(m => m.PlanoAlimentarId);
        var planos = await LerAsync(conexao, "PlanosAlimentares", l => new PlanoAlimentar
        {
            Id = l.Int("Id"), UsuarioId = l.Int("UsuarioId"), VigenteDesde = DateOnly.Parse(l.Texto("VigenteDesde"), CultureInfo.InvariantCulture),
            PercentualTreino = l.IntOuNulo("PercentualTreino"), MetaCaloriasDia = l.RealOuNulo("MetaCaloriasDia"),
            LimiteCarboDia = l.Real("LimiteCarboDia"), MetaProteinaDia = l.RealOuNulo("MetaProteinaDia"),
            DivisaoPersonalizada = l.Int("DivisaoPersonalizada") != 0, CriadaEm = l.DataHora("CriadaEm"),
        });
        foreach (var plano in planos) plano.Metas = metas[plano.Id].OrderBy(m => m.Ordem).ToList();

        var alimentos = await LerAsync(conexao, "Alimentos", l => new Alimento
        {
            Id = l.Int("Id"), Nome = l.Texto("Nome"), NomeBusca = l.Texto("NomeBusca"), Categoria = l.Texto("Categoria"),
            CarboPor100g = l.Real("CarboPor100g"), ProteinaPor100g = l.Real("ProteinaPor100g"),
            CaloriasInformadas = l.RealOuNulo("CaloriasInformadas"), GorduraPor100g = l.Real("GorduraPor100g"),
            PorcaoPadraoG = l.Real("PorcaoPadraoG"), PorcaoDescricao = l.Texto("PorcaoDescricao"), Tipos = l.Texto("Tipos"),
            Ordem = l.Int("Ordem"), UsuarioId = l.IntOuNulo("UsuarioId"), Origem = (OrigemAlimento)l.Int("Origem"),
            CodigoBarras = l.TextoOuNulo("CodigoBarras"),
        });
        var consultarFibra = await CargaInicial.ConsultaFibrasAsync(Path.Combine(AppContext.BaseDirectory, "Dados", "alimentos.json"));
        foreach (var alimento in alimentos) alimento.FibraPor100g = consultarFibra(alimento);
        var itens = (await LerAsync(conexao, "ItensRefeicao", l => new ItemRefeicao
        {
            Id = l.Int("Id"), RegistroRefeicaoId = l.Int("RegistroRefeicaoId"), AlimentoId = l.Int("AlimentoId"),
            QuantidadeG = l.Real("QuantidadeG"), SugestaoIAId = l.IntOuNulo("SugestaoIAId"),
        })).ToLookup(i => i.RegistroRefeicaoId);
        var refeicoes = await LerAsync(conexao, "Refeicoes", l => new RegistroRefeicao
        {
            Id = l.Int("Id"), UsuarioId = l.Int("UsuarioId"), DataHora = l.DataHora("DataHora"), Refeicao = l.Texto("Refeicao"),
        });
        foreach (var refeicao in refeicoes) refeicao.Itens = itens[refeicao.Id].OrderBy(i => i.Id).ToList();

        var sugestoes = await LerAsync(conexao, "SugestoesIA", l => new SugestaoIA
        {
            Id = l.Int("Id"), UsuarioId = l.Int("UsuarioId"), Entrada = (EntradaIA)l.Int("Entrada"),
            Confirmada = l.Int("Confirmada") != 0, CriadaEm = l.DataHora("CriadaEm"), ItensJson = l.Texto("ItensJson"),
        });
        var usos = await LerAsync(conexao, "UsosIA", l => new UsoIA
        {
            UsuarioId = l.Int("UsuarioId"), Data = DateOnly.Parse(l.Texto("Data"), CultureInfo.InvariantCulture),
            Quantidade = l.Int("Quantidade"),
        });
        var treinos = await LerAsync(conexao, "Treinos", l => new Treino
        {
            Id = l.Int("Id"), UsuarioId = l.Int("UsuarioId"), DataHora = l.DataHora("DataHora"), Atividade = l.Texto("Atividade"),
            Intensidade = l.Texto("Intensidade"), Minutos = l.Int("Minutos"), PesoKg = l.RealOuNulo("PesoKg"),
            CaloriasAtivas = l.Real("CaloriasAtivas"), ExecucaoJson = l.TextoOuNulo("ExecucaoJson"),
        });
        var fichas = await LerAsync(conexao, "Fichas", l => new Ficha
        {
            Id = l.Int("Id"), UsuarioId = l.Int("UsuarioId"), PlanoJson = l.Texto("PlanoJson"),
        });
        var sessoes = await LerAsync(conexao, "SessoesTreino", l => new SessaoTreino
        {
            Id = Guid.Parse(l.Texto("Id")), UsuarioId = l.Int("UsuarioId"), InicioUtc = l.DataHora("InicioUtc"),
            PlanoJson = l.Texto("PlanoJson"), SeriesJson = l.Texto("SeriesJson"), Versao = l.Int("Versao"),
        });

        // A carga inicial de alimentos e os contadores dão lugar aos IDs originais.
        await db.Alimentos.DeleteManyAsync(FilterDefinition<Alimento>.Empty);
        await db.Contadores.DeleteManyAsync(FilterDefinition<ContadorId>.Empty);
        await db.CriarIndicesAsync();

        var copiados = new Dictionary<string, long>();
        async Task Gravar<T>(IMongoCollection<T> colecao, List<T> documentos, Func<T, int>? id)
        {
            if (documentos.Count > 0) await colecao.InsertManyAsync(documentos);
            copiados[colecao.CollectionNamespace.CollectionName] = await colecao.CountDocumentsAsync(FilterDefinition<T>.Empty);
            if (id is not null && documentos.Count > 0)
                await db.Contadores.ReplaceOneAsync(c => c.Id == colecao.CollectionNamespace.CollectionName,
                    new ContadorId { Id = colecao.CollectionNamespace.CollectionName, Valor = documentos.Max(id) },
                    new ReplaceOptions { IsUpsert = true });
        }
        await Gravar(db.Usuarios, usuarios, u => u.Id);
        await Gravar(db.Alimentos, alimentos, a => a.Id);
        await Gravar(db.PlanosAlimentares, planos, p => p.Id);
        await Gravar(db.Refeicoes, refeicoes, r => r.Id);
        await Gravar(db.SugestoesIA, sugestoes, s => s.Id);
        await Gravar(db.UsosIA, usos, null);
        await Gravar(db.Treinos, treinos, t => t.Id);
        await Gravar(db.Fichas, fichas, f => f.Id);
        await Gravar(db.SessoesTreino, sessoes, null);
        // Marca a carga de alimentos como feita para não repetir a base no próximo início.
        await db.Contadores.ReplaceOneAsync(c => c.Id == "carga:alimentos", new ContadorId { Id = "carga:alimentos", Valor = 1 },
            new ReplaceOptions { IsUpsert = true });

        // As chaves do cookie mantêm as sessões abertas depois da troca de banco.
        var chaves = 0;
        if (pastaChaves is not null && Directory.Exists(pastaChaves))
        {
            foreach (var arquivo in Directory.GetFiles(pastaChaves, "*.xml"))
            {
                ChavesSessaoMongo.Guardar(db.ChavesSessao, XElement.Load(arquivo), Path.GetFileNameWithoutExtension(arquivo));
                chaves++;
            }
        }

        var esperados = new Dictionary<string, long>
        {
            ["usuarios"] = usuarios.Count, ["alimentos"] = alimentos.Count, ["planos"] = planos.Count,
            ["refeicoes"] = refeicoes.Count, ["sugestoesIA"] = sugestoes.Count, ["usosIA"] = usos.Count,
            ["treinos"] = treinos.Count, ["fichas"] = fichas.Count, ["sessoesTreino"] = sessoes.Count,
        };
        foreach (var (colecao, quantidade) in esperados)
            if (copiados[colecao] != quantidade)
                throw new InvalidOperationException($"A contagem de {colecao} não confere: {copiados[colecao]} de {quantidade}.");
        return new Resumo(copiados, chaves);
    }

    private static async Task<List<T>> LerAsync<T>(SqliteConnection conexao, string tabela, Func<Linha, T> montar)
    {
        await using var existe = conexao.CreateCommand();
        existe.CommandText = "SELECT 1 FROM sqlite_master WHERE type='table' AND name=$t";
        existe.Parameters.AddWithValue("$t", tabela);
        // Tabelas criadas em versões posteriores podem faltar num banco antigo.
        if (await existe.ExecuteScalarAsync() is null) return [];

        await using var comando = conexao.CreateCommand();
        comando.CommandText = $"SELECT * FROM \"{tabela}\"";
        await using var leitor = await comando.ExecuteReaderAsync();
        var colunas = Enumerable.Range(0, leitor.FieldCount).ToDictionary(leitor.GetName, i => i, StringComparer.OrdinalIgnoreCase);
        var lista = new List<T>();
        while (await leitor.ReadAsync()) lista.Add(montar(new Linha(leitor, colunas)));
        return lista;
    }

    private sealed class Linha(SqliteDataReader leitor, Dictionary<string, int> colunas)
    {
        private object? Valor(string coluna) =>
            colunas.TryGetValue(coluna, out var i) && !leitor.IsDBNull(i) ? leitor.GetValue(i) : null;

        public string? TextoOuNulo(string coluna) => Valor(coluna) is { } v ? Convert.ToString(v, CultureInfo.InvariantCulture) : null;
        public string Texto(string coluna) => TextoOuNulo(coluna) ?? "";
        public int? IntOuNulo(string coluna) => Valor(coluna) is { } v ? Convert.ToInt32(v, CultureInfo.InvariantCulture) : null;
        public int Int(string coluna) => IntOuNulo(coluna) ?? 0;
        public double? RealOuNulo(string coluna) => Valor(coluna) is { } v ? Convert.ToDouble(v, CultureInfo.InvariantCulture) : null;
        public double Real(string coluna) => RealOuNulo(coluna) ?? 0;

        // O EF Core gravava datas sem fuso como texto. A hora local é mantida.
        public DateTime? DataHoraOuNulo(string coluna) => TextoOuNulo(coluna) is { } texto
            ? DateTime.SpecifyKind(DateTime.Parse(texto, CultureInfo.InvariantCulture, DateTimeStyles.None), DateTimeKind.Unspecified)
            : null;
        public DateTime DataHora(string coluna) => DataHoraOuNulo(coluna) ?? default;
    }
}
