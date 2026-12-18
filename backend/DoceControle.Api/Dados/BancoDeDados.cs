using System.Globalization;
using System.Text.Json;
using DoceControle.Api.Dominio;
using MongoDB.Bson;
using MongoDB.Bson.Serialization;
using MongoDB.Bson.Serialization.Conventions;
using MongoDB.Bson.Serialization.Serializers;
using MongoDB.Driver;

namespace DoceControle.Api.Dados;

// Contador atômico por coleção. Mantém os IDs inteiros da API e do SQLite de origem.
public class ContadorId
{
    public string Id { get; set; } = "";
    public int Valor { get; set; }
}

public class BancoDeDados
{
    public BancoDeDados(IMongoDatabase banco)
    {
        Banco = banco;
        Usuarios = banco.GetCollection<Usuario>("usuarios");
        PlanosAlimentares = banco.GetCollection<PlanoAlimentar>("planos");
        Alimentos = banco.GetCollection<Alimento>("alimentos");
        Refeicoes = banco.GetCollection<RegistroRefeicao>("refeicoes");
        Treinos = banco.GetCollection<Treino>("treinos");
        Fichas = banco.GetCollection<Ficha>("fichas");
        SessoesTreino = banco.GetCollection<SessaoTreino>("sessoesTreino");
        SugestoesIA = banco.GetCollection<SugestaoIA>("sugestoesIA");
        UsosIA = banco.GetCollection<UsoIA>("usosIA");
        Contadores = banco.GetCollection<ContadorId>("contadores");
        ChavesSessao = banco.GetCollection<BsonDocument>("chavesSessao");
    }

    public IMongoDatabase Banco { get; }
    public IMongoCollection<Usuario> Usuarios { get; }
    // As metas de refeição ficam dentro do plano.
    public IMongoCollection<PlanoAlimentar> PlanosAlimentares { get; }
    public IMongoCollection<Alimento> Alimentos { get; }
    // Os itens ficam dentro da refeição e guardam apenas o código do alimento.
    public IMongoCollection<RegistroRefeicao> Refeicoes { get; }
    public IMongoCollection<Treino> Treinos { get; }
    public IMongoCollection<Ficha> Fichas { get; }
    public IMongoCollection<SessaoTreino> SessoesTreino { get; }
    public IMongoCollection<SugestaoIA> SugestoesIA { get; }
    public IMongoCollection<UsoIA> UsosIA { get; }
    public IMongoCollection<ContadorId> Contadores { get; }
    public IMongoCollection<BsonDocument> ChavesSessao { get; }

    public static BancoDeDados Conectar(string conexao, string nomeBanco)
    {
        MapeamentoMongo.Registrar();
        var opcoes = MongoClientSettings.FromConnectionString(conexao);
        opcoes.ServerSelectionTimeout = TimeSpan.FromSeconds(15);
        opcoes.ApplicationName = "TatuFit";
        return new BancoDeDados(new MongoClient(opcoes).GetDatabase(nomeBanco));
    }

    // Reserva uma faixa de IDs e devolve o primeiro.
    public async Task<int> ReservarIdsAsync<T>(IMongoCollection<T> colecao, int quantidade = 1, CancellationToken ct = default)
    {
        var contador = await Contadores.FindOneAndUpdateAsync(
            Builders<ContadorId>.Filter.Eq(c => c.Id, colecao.CollectionNamespace.CollectionName),
            Builders<ContadorId>.Update.Inc(c => c.Valor, quantidade),
            new FindOneAndUpdateOptions<ContadorId> { IsUpsert = true, ReturnDocument = ReturnDocument.After }, ct);
        return contador.Valor - quantidade + 1;
    }

    public Task<int> ProximoIdAsync<T>(IMongoCollection<T> colecao, CancellationToken ct = default) =>
        ReservarIdsAsync(colecao, 1, ct);

    // Preenche o alimento de cada item para os cálculos de nutrientes.
    public async Task CompletarItensAsync(IEnumerable<RegistroRefeicao> registros, CancellationToken ct = default)
    {
        var itens = registros.SelectMany(r => r.Itens).ToList();
        var ids = itens.Select(i => i.AlimentoId).Distinct().ToList();
        if (ids.Count == 0) return;
        var alimentos = (await Alimentos.Find(a => ids.Contains(a.Id)).ToListAsync(ct)).ToDictionary(a => a.Id);
        foreach (var item in itens)
            item.Alimento = alimentos.GetValueOrDefault(item.AlimentoId) ?? new Alimento { Id = item.AlimentoId, Nome = "Alimento removido" };
    }

    // Cota diária da IA. Incrementa o contador do dia só se ainda houver cota, numa única operação.
    // Devolve o total usado no dia ou null se a cota acabou.
    public async Task<int?> ReservarUsoIAAsync(int usuarioId, DateOnly dia, int? limite, CancellationToken ct = default)
    {
        if (limite is <= 0) return null;
        var filtro = Builders<UsoIA>.Filter.Where(x => x.UsuarioId == usuarioId && x.Data == dia);
        if (limite is { } maximo) filtro &= Builders<UsoIA>.Filter.Lt(x => x.Quantidade, maximo);
        var opcoes = new FindOneAndUpdateOptions<UsoIA> { IsUpsert = true, ReturnDocument = ReturnDocument.After };
        for (var tentativa = 0; tentativa < 5; tentativa++)
        {
            try
            {
                var uso = await UsosIA.FindOneAndUpdateAsync(filtro, Builders<UsoIA>.Update.Inc(x => x.Quantidade, 1), opcoes, ct);
                return uso.Quantidade;
            }
            catch (MongoException ex) when (ChaveDuplicada(ex))
            {
                // Com o contador cheio, o filtro falha e a inclusão esbarra no índice único: a cota acabou.
                // Sem contador cheio, foi uma corrida na criação do dia: tenta de novo.
                var atual = await UsosIA.Find(x => x.UsuarioId == usuarioId && x.Data == dia).FirstOrDefaultAsync(ct);
                if (atual is not null && limite is { } max && atual.Quantidade >= max) return null;
            }
        }
        return null;
    }

    public Task DevolverUsoIAAsync(int usuarioId, DateOnly dia) =>
        UsosIA.UpdateOneAsync(
            x => x.UsuarioId == usuarioId && x.Data == dia && x.Quantidade > 0,
            Builders<UsoIA>.Update.Inc(x => x.Quantidade, -1));

    // O MongoDB guarda datas com precisão de milissegundos. Um valor devolvido antes de ser lido
    // do banco precisa da mesma precisão para não mudar na leitura seguinte.
    public static DateTime AoMilissegundo(DateTime valor) =>
        valor.AddTicks(-(valor.Ticks % TimeSpan.TicksPerMillisecond));

    public static bool ChaveDuplicada(MongoException ex) =>
        ex is MongoWriteException { WriteError.Category: ServerErrorCategory.DuplicateKey }
        || ex is MongoCommandException { Code: 11000 };

    public async Task CriarIndicesAsync(CancellationToken ct = default)
    {
        static CreateIndexOptions Unico() => new() { Unique = true };

        await Usuarios.Indexes.CreateOneAsync(new CreateIndexModel<Usuario>(
            Builders<Usuario>.IndexKeys.Ascending(u => u.Email), Unico()), cancellationToken: ct);
        await PlanosAlimentares.Indexes.CreateOneAsync(new CreateIndexModel<PlanoAlimentar>(
            Builders<PlanoAlimentar>.IndexKeys.Ascending(p => p.UsuarioId).Ascending(p => p.VigenteDesde), Unico()), cancellationToken: ct);
        await Refeicoes.Indexes.CreateManyAsync([
            new CreateIndexModel<RegistroRefeicao>(Builders<RegistroRefeicao>.IndexKeys.Ascending(r => r.UsuarioId).Ascending(r => r.DataHora)),
            new CreateIndexModel<RegistroRefeicao>(Builders<RegistroRefeicao>.IndexKeys.Ascending("Itens.AlimentoId")),
        ], ct);
        await Treinos.Indexes.CreateOneAsync(new CreateIndexModel<Treino>(
            Builders<Treino>.IndexKeys.Ascending(t => t.UsuarioId).Ascending(t => t.DataHora)), cancellationToken: ct);
        await Alimentos.Indexes.CreateManyAsync([
            new CreateIndexModel<Alimento>(Builders<Alimento>.IndexKeys.Ascending(a => a.UsuarioId).Ascending(a => a.Ordem)),
            new CreateIndexModel<Alimento>(Builders<Alimento>.IndexKeys.Ascending(a => a.NomeBusca)),
            new CreateIndexModel<Alimento>(Builders<Alimento>.IndexKeys.Ascending(a => a.CodigoBarras)),
        ], ct);
        await Fichas.Indexes.CreateOneAsync(new CreateIndexModel<Ficha>(
            Builders<Ficha>.IndexKeys.Ascending(f => f.UsuarioId)), cancellationToken: ct);
        // Uma sessão de treino em andamento por conta.
        await SessoesTreino.Indexes.CreateOneAsync(new CreateIndexModel<SessaoTreino>(
            Builders<SessaoTreino>.IndexKeys.Ascending(s => s.UsuarioId), Unico()), cancellationToken: ct);
        await SugestoesIA.Indexes.CreateOneAsync(new CreateIndexModel<SugestaoIA>(
            Builders<SugestaoIA>.IndexKeys.Ascending(s => s.UsuarioId)), cancellationToken: ct);
        // Um contador de uso da IA por conta e dia; a cota depende deste índice.
        await UsosIA.Indexes.CreateOneAsync(new CreateIndexModel<UsoIA>(
            Builders<UsoIA>.IndexKeys.Ascending(x => x.UsuarioId).Ascending(x => x.Data), Unico()), cancellationToken: ct);
    }
}

public static class MapeamentoMongo
{
    private static int registrado;

    public static void Registrar()
    {
        if (Interlocked.Exchange(ref registrado, 1) == 1) return;
        ConventionRegistry.Register("TatuFit",
            new ConventionPack { new IgnoreExtraElementsConvention(true) }, _ => true);
        BsonSerializer.RegisterSerializer(new RelogioLocalSerializer());
        BsonSerializer.RegisterSerializer(new DataSerializer());
        BsonSerializer.RegisterSerializer(new HoraSerializer());
        BsonSerializer.RegisterSerializer(new GuidSerializer(GuidRepresentation.Standard));

        // Documentos embutidos não têm ID próprio nem referência ao documento pai.
        BsonClassMap.RegisterClassMap<MetaDeRefeicao>(m =>
        {
            m.AutoMap();
            m.UnmapMember(x => x.Id);
            m.UnmapMember(x => x.PlanoAlimentarId);
        });
        BsonClassMap.RegisterClassMap<ItemRefeicao>(m =>
        {
            m.AutoMap();
            m.UnmapMember(x => x.Id);
            m.UnmapMember(x => x.RegistroRefeicaoId);
            m.UnmapMember(x => x.Alimento);
        });
        // O contador de uso é identificado por conta e dia; o _id fica a cargo do servidor.
        BsonClassMap.RegisterClassMap<UsoIA>(m =>
        {
            m.AutoMap();
            m.UnmapMember(x => x.Id);
        });
    }

    // O diário usa a hora local sem fuso, como no SQLite. Guarda o relógio de parede e devolve sem fuso.
    private sealed class RelogioLocalSerializer : StructSerializerBase<DateTime>
    {
        public override DateTime Deserialize(BsonDeserializationContext contexto, BsonDeserializationArgs args) =>
            DateTime.SpecifyKind(
                BsonUtils.ToDateTimeFromMillisecondsSinceEpoch(contexto.Reader.ReadDateTime()), DateTimeKind.Unspecified);

        public override void Serialize(BsonSerializationContext contexto, BsonSerializationArgs args, DateTime valor) =>
            contexto.Writer.WriteDateTime(BsonUtils.ToMillisecondsSinceEpoch(DateTime.SpecifyKind(valor, DateTimeKind.Utc)));
    }

    // Texto aaaa-mm-dd: legível e ordenável nas consultas por período.
    private sealed class DataSerializer : StructSerializerBase<DateOnly>
    {
        public override DateOnly Deserialize(BsonDeserializationContext contexto, BsonDeserializationArgs args) =>
            DateOnly.ParseExact(contexto.Reader.ReadString(), "yyyy-MM-dd", CultureInfo.InvariantCulture);

        public override void Serialize(BsonSerializationContext contexto, BsonSerializationArgs args, DateOnly valor) =>
            contexto.Writer.WriteString(valor.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture));
    }

    private sealed class HoraSerializer : StructSerializerBase<TimeOnly>
    {
        public override TimeOnly Deserialize(BsonDeserializationContext contexto, BsonDeserializationArgs args) =>
            TimeOnly.Parse(contexto.Reader.ReadString(), CultureInfo.InvariantCulture);

        public override void Serialize(BsonSerializationContext contexto, BsonSerializationArgs args, TimeOnly valor) =>
            contexto.Writer.WriteString(valor.ToString("HH:mm:ss", CultureInfo.InvariantCulture));
    }
}

public static class CargaInicial
{
    private record AlimentoJson(
        string Nome, string Categoria, double Carbo, double Proteina, double Gordura, double? Fibra, double PorcaoG, string Porcao,
        string Tipos);

    private static readonly FilterDefinition<Alimento> SemCampo =
        Builders<Alimento>.Filter.Exists(a => a.FibraPor100g, false);

    private static async Task<List<AlimentoJson>> LerCatalogoAsync(string caminhoAlimentos)
    {
        await using var arquivo = File.OpenRead(caminhoAlimentos);
        var itens = await JsonSerializer.DeserializeAsync<List<AlimentoJson>>(
            arquivo, new JsonSerializerOptions(JsonSerializerDefaults.Web)) ?? [];
        if (itens.Count == 0 || itens.Any(i => i.Fibra is null or < 0 or > 100))
            throw new InvalidDataException("Confira as fibras no catálogo.");
        return itens;
    }

    // Um produto próprio pode ter o mesmo nome e outra receita.
    internal static async Task<Func<Alimento, double?>> ConsultaFibrasAsync(string caminhoAlimentos)
    {
        var tabela = (await LerCatalogoAsync(caminhoAlimentos)).ToDictionary(i => Regras.Normalizar(i.Nome));
        return a =>
        {
            if (!tabela.TryGetValue(Regras.Normalizar(a.Nome), out var item)) return null;
            if (a.UsuarioId == null) return item.Fibra;
            return a.CodigoBarras == null && a.CarboPor100g == item.Carbo
                && a.GorduraPor100g == item.Gordura && a.ProteinaPor100g == item.Proteina ? item.Fibra : null;
        };
    }

    public static async Task<long> AtualizarFibrasAsync(BancoDeDados db, string caminhoAlimentos)
    {
        var consultar = await ConsultaFibrasAsync(caminhoAlimentos);
        var operacoes = new List<WriteModel<Alimento>>();
        using var cursor = await db.Alimentos.Find(SemCampo).ToCursorAsync();
        long alterados = 0;
        while (await cursor.MoveNextAsync())
        {
            foreach (var a in cursor.Current)
            {
                var fibra = consultar(a);
                var filtro = SemCampo & Builders<Alimento>.Filter.Eq(x => x.Id, a.Id);
                operacoes.Add(new UpdateOneModel<Alimento>(filtro, Builders<Alimento>.Update.Set(x => x.FibraPor100g, fibra)));
            }
            if (operacoes.Count == 0) continue;
            alterados += (await db.Alimentos.BulkWriteAsync(operacoes)).ModifiedCount;
            operacoes.Clear();
        }
        return alterados;
    }

    public static async Task<string> CoberturaAsync(BancoDeDados db)
    {
        var alimentos = await db.Alimentos.Find(_ => true)
            .Project(a => new { a.Id, a.UsuarioId, a.FibraPor100g }).ToListAsync();
        var conhecidos = alimentos.Where(a => a.FibraPor100g != null).Select(a => a.Id).ToHashSet();
        using var cursor = await db.Refeicoes.Find(_ => true).Project(r => r.Itens.Select(i => i.AlimentoId)).ToCursorAsync();
        int itens = 0, completos = 0, refeicoes = 0;
        while (await cursor.MoveNextAsync())
            foreach (var ids in cursor.Current)
            {
                refeicoes++;
                itens += ids.Count();
                completos += ids.Count(conhecidos.Contains);
            }
        return $"Alimentos com fibra {conhecidos.Count}/{alimentos.Count}, base sem valor {alimentos.Count(a => a.UsuarioId == null && a.FibraPor100g == null)}, sem campo {await db.Alimentos.CountDocumentsAsync(SemCampo)}, refeições {refeicoes}, itens com fibra {completos}/{itens}.";
    }

    public static async Task PrepararAsync(BancoDeDados db, string caminhoAlimentos)
    {
        await db.CriarIndicesAsync();
        if (await db.Alimentos.Find(a => a.UsuarioId == null).AnyAsync())
        {
            if (await db.Alimentos.Find(SemCampo).AnyAsync())
                await AtualizarFibrasAsync(db, caminhoAlimentos);
            return;
        }

        // Evita carga dupla quando duas instâncias iniciam juntas.
        try
        {
            await db.Contadores.InsertOneAsync(new ContadorId { Id = "carga:alimentos", Valor = 1 });
        }
        catch (MongoWriteException ex) when (BancoDeDados.ChaveDuplicada(ex))
        {
            return;
        }

        var itens = await LerCatalogoAsync(caminhoAlimentos);

        var primeiro = await db.ReservarIdsAsync(db.Alimentos, itens.Count);
        await db.Alimentos.InsertManyAsync(itens.Select((a, i) => new Alimento
        {
            Id = primeiro + i,
            Nome = a.Nome,
            NomeBusca = Regras.Normalizar(a.Nome),
            Categoria = a.Categoria,
            CarboPor100g = a.Carbo,
            ProteinaPor100g = a.Proteina,
            GorduraPor100g = a.Gordura,
            FibraPor100g = a.Fibra,
            PorcaoPadraoG = a.PorcaoG,
            PorcaoDescricao = a.Porcao,
            Tipos = a.Tipos,
            Ordem = i,
        }));
    }
}
