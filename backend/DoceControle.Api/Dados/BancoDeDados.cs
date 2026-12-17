using System.Text.Json;
using DoceControle.Api.Dominio;
using Microsoft.EntityFrameworkCore;

namespace DoceControle.Api.Dados;

public class BancoDeDados(DbContextOptions<BancoDeDados> opcoes) : DbContext(opcoes)
{
    public DbSet<Ficha> Fichas => Set<Ficha>();
    public DbSet<SessaoTreino> SessoesTreino => Set<SessaoTreino>();
    public DbSet<Treino> Treinos => Set<Treino>();
    public DbSet<Usuario> Usuarios => Set<Usuario>();
    public DbSet<PlanoAlimentar> PlanosAlimentares => Set<PlanoAlimentar>();
    public DbSet<MetaDeRefeicao> MetasDeRefeicao => Set<MetaDeRefeicao>();
    public DbSet<Alimento> Alimentos => Set<Alimento>();
    public DbSet<RegistroRefeicao> Refeicoes => Set<RegistroRefeicao>();
    public DbSet<ItemRefeicao> ItensRefeicao => Set<ItemRefeicao>();
    public DbSet<SugestaoIA> SugestoesIA => Set<SugestaoIA>();
    public DbSet<UsoIA> UsosIA => Set<UsoIA>();

    protected override void OnModelCreating(ModelBuilder m)
    {
        m.Entity<Usuario>(e =>
        {
            e.HasIndex(u => u.Email).IsUnique();
            e.HasMany(u => u.PlanosAlimentares).WithOne().HasForeignKey(p => p.UsuarioId).OnDelete(DeleteBehavior.Cascade);
            e.HasMany(u => u.Refeicoes).WithOne().HasForeignKey(r => r.UsuarioId).OnDelete(DeleteBehavior.Cascade);
            e.HasMany<SugestaoIA>().WithOne().HasForeignKey(s => s.UsuarioId).OnDelete(DeleteBehavior.Cascade);
            e.HasMany<Ficha>().WithOne().HasForeignKey(t => t.UsuarioId).OnDelete(DeleteBehavior.Cascade);
            e.HasMany<SessaoTreino>().WithOne().HasForeignKey(t => t.UsuarioId).OnDelete(DeleteBehavior.Cascade);
            e.HasMany<Treino>().WithOne().HasForeignKey(t => t.UsuarioId).OnDelete(DeleteBehavior.Cascade);
            e.HasMany<UsoIA>().WithOne().HasForeignKey(x => x.UsuarioId).OnDelete(DeleteBehavior.Cascade);
        });

        m.Entity<PlanoAlimentar>(e =>
        {
            e.HasIndex(p => new { p.UsuarioId, p.VigenteDesde }).IsUnique();
            e.HasMany(p => p.Metas).WithOne().HasForeignKey(x => x.PlanoAlimentarId).OnDelete(DeleteBehavior.Cascade);
        });

        m.Entity<RegistroRefeicao>(e =>
        {
            e.HasIndex(r => new { r.UsuarioId, r.DataHora });
            e.HasMany(r => r.Itens).WithOne().HasForeignKey(i => i.RegistroRefeicaoId).OnDelete(DeleteBehavior.Cascade);
        });

        m.Entity<ItemRefeicao>(e =>
        {
            e.HasOne(i => i.Alimento).WithMany().HasForeignKey(i => i.AlimentoId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne<SugestaoIA>().WithMany().HasForeignKey(i => i.SugestaoIAId).OnDelete(DeleteBehavior.SetNull);
        });

        m.Entity<SessaoTreino>().HasIndex(s => s.UsuarioId).IsUnique();
        m.Entity<SessaoTreino>().Property(s => s.Versao).IsConcurrencyToken();
        m.Entity<Treino>().HasIndex(t => new { t.UsuarioId, t.DataHora });
        m.Entity<UsoIA>().HasIndex(x => new { x.UsuarioId, x.Data }).IsUnique();
        m.Entity<Alimento>(e =>
        {
            e.HasIndex(a => a.NomeBusca);
            e.HasIndex(a => a.CodigoBarras);
            e.HasOne<Usuario>().WithMany().HasForeignKey(a => a.UsuarioId).OnDelete(DeleteBehavior.Cascade);
        });
    }
}

public static class CargaInicial
{
    // EnsureCreated só cria bancos vazios. Em bases locais antigas, preservar contas e planos.
    private static async Task AtualizarEsquemaAsync(BancoDeDados db)
    {
        await using var transacao = await db.Database.BeginTransactionAsync();
        // Um aceite antigo não autoriza o envio para um provedor diferente.
        if (!await db.Database.SqlQueryRaw<int>("SELECT 1 AS Value FROM pragma_table_info('Usuarios') WHERE name='ConsentimentoGroqEm'").AnyAsync())
            await db.Database.ExecuteSqlRawAsync("ALTER TABLE Usuarios ADD COLUMN ConsentimentoGroqEm TEXT");
        if (!await db.Database.SqlQueryRaw<int>("SELECT 1 AS Value FROM pragma_table_info('PlanosAlimentares') WHERE name='MetaCaloriasDia'").AnyAsync())
            await db.Database.ExecuteSqlRawAsync("ALTER TABLE PlanosAlimentares ADD COLUMN MetaCaloriasDia REAL");
        if (!await db.Database.SqlQueryRaw<int>("SELECT 1 AS Value FROM pragma_table_info('Alimentos') WHERE name='CaloriasInformadas'").AnyAsync())
            await db.Database.ExecuteSqlRawAsync("ALTER TABLE Alimentos ADD COLUMN CaloriasInformadas REAL");
        if (!await db.Database.SqlQueryRaw<int>("SELECT 1 AS Value FROM pragma_table_info('PlanosAlimentares') WHERE name='PercentualTreino'").AnyAsync())
            await db.Database.ExecuteSqlRawAsync("ALTER TABLE PlanosAlimentares ADD COLUMN PercentualTreino INTEGER");
        await db.Database.ExecuteSqlRawAsync("""
            CREATE TABLE IF NOT EXISTS Treinos (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                UsuarioId INTEGER NOT NULL REFERENCES Usuarios(Id) ON DELETE CASCADE,
                DataHora TEXT NOT NULL, Atividade TEXT NOT NULL, Intensidade TEXT NOT NULL,
                Minutos INTEGER NOT NULL, PesoKg REAL, CaloriasAtivas REAL NOT NULL
            );
            CREATE INDEX IF NOT EXISTS IX_Treinos_UsuarioId_DataHora ON Treinos (UsuarioId, DataHora);
            """);
        if (!await db.Database.SqlQueryRaw<int>("SELECT 1 AS Value FROM pragma_table_info('Treinos') WHERE name='ExecucaoJson'").AnyAsync())
            await db.Database.ExecuteSqlRawAsync("ALTER TABLE Treinos ADD COLUMN ExecucaoJson TEXT");
        await db.Database.ExecuteSqlRawAsync("""
            CREATE TABLE IF NOT EXISTS Fichas (
                Id INTEGER PRIMARY KEY AUTOINCREMENT,
                UsuarioId INTEGER NOT NULL REFERENCES Usuarios(Id) ON DELETE CASCADE,
                PlanoJson TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS IX_Fichas_UsuarioId ON Fichas (UsuarioId);
            CREATE TABLE IF NOT EXISTS SessoesTreino (
                Id TEXT PRIMARY KEY NOT NULL,
                UsuarioId INTEGER NOT NULL REFERENCES Usuarios(Id) ON DELETE CASCADE,
                InicioUtc TEXT NOT NULL, PlanoJson TEXT NOT NULL, SeriesJson TEXT NOT NULL, Versao INTEGER NOT NULL
            );
            CREATE UNIQUE INDEX IF NOT EXISTS IX_SessoesTreino_UsuarioId ON SessoesTreino (UsuarioId);
            """);
        await transacao.CommitAsync();
    }

    private record AlimentoJson(
        string Nome, string Categoria, double Carbo, double Proteina, double Gordura, double PorcaoG, string Porcao,
        string Tipos);

    public static async Task PrepararAsync(BancoDeDados db, string caminhoAlimentos)
    {
        await db.Database.EnsureCreatedAsync();
        await AtualizarEsquemaAsync(db);
        if (await db.Alimentos.AnyAsync(a => a.UsuarioId == null)) return;

        await using var arquivo = File.OpenRead(caminhoAlimentos);
        var itens = await JsonSerializer.DeserializeAsync<List<AlimentoJson>>(
            arquivo, new JsonSerializerOptions(JsonSerializerDefaults.Web)) ?? [];

        db.Alimentos.AddRange(itens.Select((a, i) => new Alimento
        {
            Nome = a.Nome,
            NomeBusca = Regras.Normalizar(a.Nome),
            Categoria = a.Categoria,
            CarboPor100g = a.Carbo,
            ProteinaPor100g = a.Proteina,
            GorduraPor100g = a.Gordura,
            PorcaoPadraoG = a.PorcaoG,
            PorcaoDescricao = a.Porcao,
            Tipos = a.Tipos,
            Ordem = i,
        }));
        await db.SaveChangesAsync();
    }
}
