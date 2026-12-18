namespace DoceControle.Api.Dominio;

// classes do diagrama de classes, com nomes sem acento

public enum Plano { Gratuito = 0, Premium = 1 }

public enum EntradaIA { Texto = 0, Foto = 1 }

public enum OrigemAlimento { Base = 0, Manual = 1, IA = 2, CodigoBarras = 3 }

public class Usuario
{
    public int Id { get; set; }
    public string Nome { get; set; } = "";
    public string Email { get; set; } = "";
    public string SenhaHash { get; set; } = "";

    public DateTime ConsentimentoEm { get; set; }

    public DateTime? ConsentimentoGroqEm { get; set; }

    public Plano Plano { get; set; } = Plano.Gratuito;

    public DateTime CriadoEm { get; set; }

    // Sobe ao sair e ao trocar a senha: os logins emitidos antes deixam de valer em todos os aparelhos.
    public int VersaoSessao { get; set; }

    // Termos de privacidade aceitos. Contas anteriores a 18/12/2026 ficam com a versão 0 até aceitar os novos.
    public int VersaoTermos { get; set; }
    public DateTime? TermosAceitosEm { get; set; }
    public DateTime? MaioridadeDeclaradaEm { get; set; }
}

// O peso atual e as demais respostas do quiz não fazem parte do plano salvo.
public class MetaPerdaPeso
{
    public double Quilos { get; set; }
    public DateOnly Inicio { get; set; }

    [System.Text.Json.Serialization.JsonIgnore(Condition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull)]
    [MongoDB.Bson.Serialization.Attributes.BsonIgnoreIfNull]
    public DateOnly? Fim { get; set; }

    // Metas anteriores ao calendário continuam válidas sem regravar os planos.
    [System.Text.Json.Serialization.JsonIgnore(Condition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull)]
    [MongoDB.Bson.Serialization.Attributes.BsonIgnoreIfNull]
    public int? Semanas { get; set; }
}

public class PlanoAlimentar
{
    public int Id { get; set; }
    public int UsuarioId { get; set; }

    public DateOnly VigenteDesde { get; set; }

    public int? PercentualTreino { get; set; }
    public double? MetaCaloriasDia { get; set; }

    // Zero no plano indica limite ausente, exposto como null na API (herança do esquema SQLite).
    public double LimiteCarboDia { get; set; }

    public MetaPerdaPeso? MetaPerda { get; set; }
    public double? MetaGorduraDia { get; set; }
    public double? MetaFibraDia { get; set; }
    public double? MetaProteinaDia { get; set; }

    public bool DivisaoPersonalizada { get; set; }
    public DateTime CriadaEm { get; set; }

    public List<MetaDeRefeicao> Metas { get; set; } = [];

    public void GerarDieta(IReadOnlyList<(string Nome, TimeOnly Horario, double? LimiteCarbo)> refeicoes)
    {
        if (refeicoes.Count == 0) throw new ArgumentException("Informe ao menos uma refeição.");

        var personalizada = DivisaoPersonalizada;
        var partes = LimiteCarboDia == 0 ? new double[refeicoes.Count] : personalizada
            ? refeicoes.Select(r => r.LimiteCarbo ?? 0).ToArray()
            : Regras.DividirIgualmente(LimiteCarboDia, refeicoes.Count);

        if (!Regras.DivisaoRespeitaLimite(LimiteCarboDia, partes))
            throw new InvalidOperationException("A soma das refeições ultrapassa o limite diário de carboidratos.");

        double? proteinaPorRefeicao = MetaProteinaDia is { } meta
            ? Regras.DividirIgualmente(meta, refeicoes.Count)[0]
            : null;

        Metas = refeicoes
            .Select((r, i) => new MetaDeRefeicao
            {
                Nome = r.Nome,
                Horario = r.Horario,
                LimiteCarbo = partes[i],
                MetaProteina = proteinaPorRefeicao,
                Ordem = i,
            })
            .ToList();
    }
}

public class MetaDeRefeicao
{
    public int Id { get; set; }
    public int PlanoAlimentarId { get; set; }
    public string Nome { get; set; } = "";
    public TimeOnly Horario { get; set; }
    public double LimiteCarbo { get; set; }
    public double? MetaProteina { get; set; }
    public int Ordem { get; set; }
}

public class Alimento
{
    public int Id { get; set; }
    public string Nome { get; set; } = "";

    public string NomeBusca { get; set; } = "";

    public string Categoria { get; set; } = "";
    public double CarboPor100g { get; set; }
    public double ProteinaPor100g { get; set; }
    public double? CaloriasInformadas { get; set; }
    public double CaloriasPor100g => CaloriasInformadas ?? Regras.EstimarCalorias(CarboPor100g, ProteinaPor100g, GorduraPor100g);
    public double? FibraPor100g { get; set; }
    public double GorduraPor100g { get; set; }

    public double PorcaoPadraoG { get; set; }
    public string PorcaoDescricao { get; set; } = "";

    public string Tipos { get; set; } = "";

    public int Ordem { get; set; }

    public int? UsuarioId { get; set; }

    public OrigemAlimento Origem { get; set; }

    public string? CodigoBarras { get; set; }
}

public class RegistroRefeicao
{
    public int Id { get; set; }
    public int UsuarioId { get; set; }
    public DateTime DataHora { get; set; }

    public string Refeicao { get; set; } = "";

    public List<ItemRefeicao> Itens { get; set; } = [];

    public double TotalCalorias() => Itens.Sum(i => i.Calorias());

    public double TotalCarbo() => Itens.Sum(i => i.Carbo());

    public double TotalProteina() => Itens.Sum(i => i.Proteina());

    public double TotalFibra() => Itens.Sum(i => i.Fibra() ?? 0);
    public bool FibraIncompleta() => Itens.Any(i => i.Alimento.FibraPor100g is null);
    public double TotalGordura() => Itens.Sum(i => i.Gordura());
}

public class ItemRefeicao
{
    public int Id { get; set; }
    public int RegistroRefeicaoId { get; set; }
    public int AlimentoId { get; set; }
    public Alimento Alimento { get; set; } = null!;
    public double QuantidadeG { get; set; }

    public int? SugestaoIAId { get; set; }

    public double Calorias() => Regras.Nutriente(QuantidadeG, Alimento.CaloriasPor100g);

    public double Carbo() => Regras.Nutriente(QuantidadeG, Alimento.CarboPor100g);

    public double Proteina() => Regras.Nutriente(QuantidadeG, Alimento.ProteinaPor100g);

    public double? Fibra() => Alimento.FibraPor100g is { } fibra ? Regras.Nutriente(QuantidadeG, fibra) : null;
    public double Gordura() => Regras.Nutriente(QuantidadeG, Alimento.GorduraPor100g);
}

public class SugestaoIA
{
    public int Id { get; set; }
    public int UsuarioId { get; set; }
    public EntradaIA Entrada { get; set; }
    public bool Confirmada { get; set; }
    public DateTime CriadaEm { get; set; }

    public string ItensJson { get; set; } = "[]";

    public void Confirmar()
    {
        if (Confirmada) throw new InvalidOperationException("Esta sugestão já foi confirmada.");
        Confirmada = true;
    }
}

public class UsoIA
{
    public int Id { get; set; }
    public int UsuarioId { get; set; }
    public DateOnly Data { get; set; }
    public int Quantidade { get; set; }
}

public class Treino
{
    public int Id { get; set; }
    public int UsuarioId { get; set; }
    public DateTime DataHora { get; set; }
    public string Atividade { get; set; } = "";
    public string Intensidade { get; set; } = "";
    public int Minutos { get; set; }
    public double? PesoKg { get; set; }
    public double CaloriasAtivas { get; set; }
    public string? ExecucaoJson { get; set; }
}
