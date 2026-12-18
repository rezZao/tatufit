using DoceControle.Api.Dados;
using DoceControle.Api.Dominio;
using Microsoft.Data.Sqlite;
using MongoDB.Driver;

// Verificações da camada MongoDB. Usam um banco descartável apagado ao final.
public static class TestesMongo
{
    public static async Task ExecutarAsync(string conexao, Action<bool, string> conferir)
    {
        var nome = "tatufit_teste_" + Guid.NewGuid().ToString("N")[..12];
        var db = BancoDeDados.Conectar(conexao, nome);
        try
        {
            await db.CriarIndicesAsync();
            await DatasAsync(db, conferir);
            await ContadoresAsync(db, conferir);
            await CotaAsync(db, conferir);
            await SessaoUnicaAsync(db, conferir);
        }
        finally
        {
            await db.Banco.Client.DropDatabaseAsync(nome);
        }

        var nomeImportacao = nome + "_imp";
        var destino = BancoDeDados.Conectar(conexao, nomeImportacao);
        try
        {
            await ImportacaoAsync(destino, conferir);
        }
        finally
        {
            await destino.Banco.Client.DropDatabaseAsync(nomeImportacao);
        }
    }

    private static async Task DatasAsync(BancoDeDados db, Action<bool, string> conferir)
    {
        var quando = new DateTime(2026, 12, 17, 22, 30, 15, 250, DateTimeKind.Unspecified);
        await db.Treinos.InsertOneAsync(new Treino { Id = 1, UsuarioId = 7, DataHora = quando, Atividade = "Caminhada", Intensidade = "Leve", Minutos = 30 });
        var lido = await db.Treinos.Find(t => t.Id == 1).FirstAsync();
        conferir(lido.DataHora == quando && lido.DataHora.Kind == DateTimeKind.Unspecified, "Hora local preservada, sem fuso");

        var inicio = new DateTime(2026, 12, 17);
        var fim = inicio.AddDays(1);
        var doDia = await db.Treinos.Find(t => t.UsuarioId == 7 && t.DataHora >= inicio && t.DataHora < fim).CountDocumentsAsync();
        conferir(doDia == 1, "Consulta por dia local, inclusive às 22h30");

        var plano = new PlanoAlimentar { Id = 1, UsuarioId = 7, VigenteDesde = new DateOnly(2026, 12, 17), LimiteCarboDia = 150 };
        plano.GerarDieta([("Almoço", new TimeOnly(12, 30), null), ("Jantar", new TimeOnly(19, 0), null)]);
        await db.PlanosAlimentares.InsertOneAsync(plano);
        var data = new DateOnly(2026, 12, 20);
        var vigente = await db.PlanosAlimentares.Find(p => p.UsuarioId == 7 && p.VigenteDesde <= data).FirstOrDefaultAsync();
        conferir(vigente?.Metas.Count == 2 && vigente.Metas[0].Horario == new TimeOnly(12, 30) && vigente.Metas[1].LimiteCarbo == 75,
            "Plano com metas embutidas, data e horário");
    }

    private static async Task ContadoresAsync(BancoDeDados db, Action<bool, string> conferir)
    {
        var ids = await Task.WhenAll(Enumerable.Range(0, 40).Select(_ => db.ProximoIdAsync(db.Fichas)));
        conferir(ids.Distinct().Count() == 40 && ids.Min() == 1 && ids.Max() == 40, "IDs sequenciais sem repetição em paralelo");
        var faixa = await db.ReservarIdsAsync(db.Fichas, 10);
        conferir(faixa == 41 && await db.ProximoIdAsync(db.Fichas) == 51, "Reserva de faixa de IDs");
    }

    private static async Task CotaAsync(BancoDeDados db, Action<bool, string> conferir)
    {
        var dia = new DateOnly(2026, 12, 17);
        var tentativas = await Task.WhenAll(Enumerable.Range(0, 20).Select(_ => db.ReservarUsoIAAsync(11, dia, 3)));
        conferir(tentativas.Count(t => t is not null) == 3, "Cota de 3 usos respeitada com 20 pedidos simultâneos");
        await db.DevolverUsoIAAsync(11, dia);
        conferir(await db.ReservarUsoIAAsync(11, dia, 3) == 3 && await db.ReservarUsoIAAsync(11, dia, 3) is null,
            "Uso devolvido após falha da IA volta para a cota");
        var semLimite = await Task.WhenAll(Enumerable.Range(0, 10).Select(_ => db.ReservarUsoIAAsync(12, dia, null)));
        conferir(semLimite.All(t => t is not null) && semLimite.Max() == 10, "Plano sem limite conta todos os usos");
        conferir(await db.ReservarUsoIAAsync(13, dia, 0) is null, "Limite zero bloqueia");
    }

    private static async Task SessaoUnicaAsync(BancoDeDados db, Action<bool, string> conferir)
    {
        await db.SessoesTreino.InsertOneAsync(new SessaoTreino { Id = Guid.NewGuid(), UsuarioId = 21, InicioUtc = DateTime.UtcNow, PlanoJson = "{}" });
        var recusada = false;
        try
        {
            await db.SessoesTreino.InsertOneAsync(new SessaoTreino { Id = Guid.NewGuid(), UsuarioId = 21, InicioUtc = DateTime.UtcNow, PlanoJson = "{}" });
        }
        catch (MongoWriteException ex) when (BancoDeDados.ChaveDuplicada(ex))
        {
            recusada = true;
        }
        conferir(recusada, "Uma sessão de treino em andamento por conta");
    }

    private static async Task ImportacaoAsync(BancoDeDados db, Action<bool, string> conferir)
    {
        var pasta = Path.Combine(Path.GetTempPath(), "tatufit-importacao-" + Guid.NewGuid().ToString("N")[..8]);
        Directory.CreateDirectory(Path.Combine(pasta, "chaves"));
        var caminho = Path.Combine(pasta, "dieta.db");
        try
        {
            await CriarSqliteAsync(caminho);
            await File.WriteAllTextAsync(Path.Combine(pasta, "chaves", "key-teste.xml"), "<key id=\"teste\" version=\"1\" />");

            // O site pode ter sido aberto antes da importação: a carga da base é substituída.
            await CargaInicial.PrepararAsync(db, Path.Combine(AppContext.BaseDirectory, "Dados", "alimentos.json"));
            var catalogo = Path.Combine(AppContext.BaseDirectory, "Dados", "alimentos.json");
            conferir(await db.Alimentos.CountDocumentsAsync(a => a.FibraPor100g == null) == 0, "Catálogo com fibras");
            await db.Alimentos.UpdateOneAsync(a => a.Nome == "Arroz branco cozido",
                Builders<Alimento>.Update.Unset(a => a.FibraPor100g));
            await db.Alimentos.UpdateOneAsync(a => a.Nome == "Arroz integral cozido",
                Builders<Alimento>.Update.Set(a => a.FibraPor100g, 0));
            conferir(await CargaInicial.AtualizarFibrasAsync(db, catalogo) == 1, "Migração preenche apenas o campo ausente");
            conferir(await CargaInicial.AtualizarFibrasAsync(db, catalogo) == 0, "Migração idempotente");
            conferir((await db.Alimentos.Find(a => a.Nome == "Arroz integral cozido").FirstAsync()).FibraPor100g == 0, "Zero preservado");
            var resumo = await ImportadorSqlite.ImportarAsync(db, caminho, Path.Combine(pasta, "chaves"));

            conferir((await db.Alimentos.Find(a => a.Id == 1).FirstAsync()).FibraPor100g == 1.6, "Importação recupera fibras do arroz");
            conferir((await db.Alimentos.Find(a => a.Id == 9).FirstAsync()).FibraPor100g == null, "Importação preserva ausência de rótulo");
            conferir(resumo.Copiados["usuarios"] == 1 && resumo.Copiados["alimentos"] == 2 && resumo.Copiados["refeicoes"] == 1
                && resumo.Copiados["planos"] == 1 && resumo.Copiados["treinos"] == 1 && resumo.Copiados["fichas"] == 1
                && resumo.Copiados["sessoesTreino"] == 1 && resumo.Copiados["sugestoesIA"] == 1 && resumo.Copiados["usosIA"] == 1
                && resumo.Chaves == 1, "Importação conta todas as tabelas e a chave de sessão");

            var refeicao = await db.Refeicoes.Find(r => r.Id == 5).FirstAsync();
            conferir(refeicao.DataHora == new DateTime(2026, 12, 16, 12, 45, 0) && refeicao.Itens.Count == 2
                && refeicao.Itens[1].AlimentoId == 9 && refeicao.Itens[1].SugestaoIAId == 3, "Refeição importada com itens e hora local");

            await db.CompletarItensAsync([refeicao]);
            conferir(refeicao.TotalCarbo() == 28 + 10, "Totais calculados com os alimentos importados");

            var plano = await db.PlanosAlimentares.Find(p => p.Id == 4).FirstAsync();
            conferir(plano.VigenteDesde == new DateOnly(2026, 12, 1) && plano.Metas.Select(m => m.Nome).SequenceEqual(["Café", "Almoço"])
                && plano.MetaCaloriasDia == 2000 && plano.PercentualTreino == 50, "Plano importado com metas na ordem");

            var sessao = await db.SessoesTreino.Find(s => s.UsuarioId == 2).FirstAsync();
            conferir(sessao.Id == Guid.Parse("6f9619ff-8b86-d011-b42d-00c04fc964ff") && sessao.Versao == 3, "Sessão em andamento importada");

            conferir(await db.ProximoIdAsync(db.Usuarios) == 3 && await db.ProximoIdAsync(db.Alimentos) == 10
                && await db.ProximoIdAsync(db.Refeicoes) == 6, "Contadores continuam após os IDs importados");

            var repetida = false;
            try { await ImportadorSqlite.ImportarAsync(db, caminho, null); }
            catch (InvalidOperationException) { repetida = true; }
            conferir(repetida, "Segunda importação recusada");
        }
        finally
        {
            SqliteConnection.ClearAllPools();
            Directory.Delete(pasta, recursive: true);
        }
    }

    // Esquema e formatos gravados pelo EF Core na versão SQLite.
    private static async Task CriarSqliteAsync(string caminho)
    {
        await using var conexao = new SqliteConnection($"Data Source={caminho}");
        await conexao.OpenAsync();
        await using var comando = conexao.CreateCommand();
        comando.CommandText = """
            CREATE TABLE Usuarios (Id INTEGER PRIMARY KEY, Nome TEXT, Email TEXT, SenhaHash TEXT, ConsentimentoEm TEXT,
                ConsentimentoGroqEm TEXT, Plano INTEGER, CriadoEm TEXT);
            INSERT INTO Usuarios VALUES (2, 'Teste', 'teste@exemplo.com', 'hash', '2026-12-01 08:00:00', NULL, 0, '2026-12-01 08:00:00');
            CREATE TABLE PlanosAlimentares (Id INTEGER PRIMARY KEY, UsuarioId INTEGER, VigenteDesde TEXT, PercentualTreino INTEGER,
                MetaCaloriasDia REAL, LimiteCarboDia REAL, MetaProteinaDia REAL, DivisaoPersonalizada INTEGER, CriadaEm TEXT);
            INSERT INTO PlanosAlimentares VALUES (4, 2, '2026-12-01', 50, 2000, 0, NULL, 0, '2026-12-01 08:05:00.1234567');
            CREATE TABLE MetasDeRefeicao (Id INTEGER PRIMARY KEY, PlanoAlimentarId INTEGER, Nome TEXT, Horario TEXT, LimiteCarbo REAL,
                MetaProteina REAL, Ordem INTEGER);
            INSERT INTO MetasDeRefeicao VALUES (8, 4, 'Almoço', '12:00:00', 0, NULL, 1), (7, 4, 'Café', '07:30:00', 0, NULL, 0);
            CREATE TABLE Alimentos (Id INTEGER PRIMARY KEY, Nome TEXT, NomeBusca TEXT, Categoria TEXT, CarboPor100g REAL,
                ProteinaPor100g REAL, CaloriasInformadas REAL, GorduraPor100g REAL, PorcaoPadraoG REAL, PorcaoDescricao TEXT,
                Tipos TEXT, Ordem INTEGER, UsuarioId INTEGER, Origem INTEGER, CodigoBarras TEXT);
            INSERT INTO Alimentos VALUES (1, 'Arroz branco cozido', 'arroz branco cozido', 'Cereais', 28, 2.5, NULL, 0.2, 100, '4 colheres', 'almoco', 0, NULL, 0, NULL),
                (9, 'Iogurte', 'iogurte', 'Meus alimentos', 5, 4, 60, 3, 170, '1 pote', '', 100000, 2, 3, '7891234567895');
            CREATE TABLE Refeicoes (Id INTEGER PRIMARY KEY, UsuarioId INTEGER, DataHora TEXT, Refeicao TEXT);
            INSERT INTO Refeicoes VALUES (5, 2, '2026-12-16 12:45:00', 'Almoço');
            CREATE TABLE ItensRefeicao (Id INTEGER PRIMARY KEY, RegistroRefeicaoId INTEGER, AlimentoId INTEGER, QuantidadeG REAL, SugestaoIAId INTEGER);
            INSERT INTO ItensRefeicao VALUES (10, 5, 1, 100, NULL), (11, 5, 9, 200, 3);
            CREATE TABLE SugestoesIA (Id INTEGER PRIMARY KEY, UsuarioId INTEGER, Entrada INTEGER, Confirmada INTEGER, CriadaEm TEXT, ItensJson TEXT);
            INSERT INTO SugestoesIA VALUES (3, 2, 0, 1, '2026-12-16 12:40:00', '[]');
            CREATE TABLE UsosIA (Id INTEGER PRIMARY KEY, UsuarioId INTEGER, Data TEXT, Quantidade INTEGER);
            INSERT INTO UsosIA VALUES (1, 2, '2026-12-16', 2);
            CREATE TABLE Treinos (Id INTEGER PRIMARY KEY, UsuarioId INTEGER, DataHora TEXT, Atividade TEXT, Intensidade TEXT,
                Minutos INTEGER, PesoKg REAL, CaloriasAtivas REAL, ExecucaoJson TEXT);
            INSERT INTO Treinos VALUES (6, 2, '2026-12-16 18:00:00', 'Caminhada', 'Moderada', 40, 80, 150, NULL);
            CREATE TABLE Fichas (Id INTEGER PRIMARY KEY, UsuarioId INTEGER, PlanoJson TEXT);
            INSERT INTO Fichas VALUES (2, 2, '{"Nome":"A","Exercicios":[{"Codigo":"supino","Series":3,"Repeticoes":10,"CargaKg":null}]}');
            CREATE TABLE SessoesTreino (Id TEXT PRIMARY KEY, UsuarioId INTEGER, InicioUtc TEXT, PlanoJson TEXT, SeriesJson TEXT, Versao INTEGER);
            INSERT INTO SessoesTreino VALUES ('6F9619FF-8B86-D011-B42D-00C04FC964FF', 2, '2026-12-17 10:00:00', '{}', '[]', 3);
            """;
        await comando.ExecuteNonQueryAsync();
    }
}
