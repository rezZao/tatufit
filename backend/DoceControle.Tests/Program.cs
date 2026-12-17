using DoceControle.Api.Dominio;

// Verificações determinísticas, sem servidor e sem dependência de um executor de testes.
var total = 0;
void Conferir(bool condicao, string cenario)
{
    if (!condicao) throw new InvalidOperationException(cenario);
    total++;
}

Conferir(Regras.EstimarCalorias(10, 5, 2) == 78, "Energia estimada pelos macronutrientes");
Conferir(Regras.Nutriente(50, 78) == 39, "Energia proporcional à porção");
Conferir(Regras.CaloriasAtivas(1, 60, 50) == 0, "Desconto do repouso");
Conferir(Regras.CaloriasAtivas(6, 60, 30) == 150, "Duração em minutos");
Conferir(Regras.CaloriasAtivas(3.8, 75, 35) == 122.5, "Atividade moderada");
Conferir(Regras.AjustarMeta(null, 50, 300) == (0, (double?)null), "Sem meta base");
Conferir(Regras.AjustarMeta(2000, null, 300) == (0, 2000), "Percentual ausente");
Conferir(Regras.AjustarMeta(2000, 0, 300) == (0, 2000), "Ajuste desativado");
Conferir(Regras.AjustarMeta(2000, 50, 300) == (150, 2150), "Ajuste parcial");
Conferir(Regras.AjustarMeta(2000, 100, 300) == (300, 2300), "Ajuste integral");
Conferir(Regras.AjustarMeta(2000, 33, 125) == (41.3, 2041.3), "Arredondamento do ajuste");
Console.WriteLine($"{total} verificações aprovadas.");

// Integração com o MongoDB: roda quando Mongo__ConexaoUrl está no ambiente.
// Cria bancos descartáveis tatufit_teste_* e os apaga ao final. Não toca no banco do site.
var conexaoMongo = Environment.GetEnvironmentVariable("Mongo__ConexaoUrl");
if (string.IsNullOrWhiteSpace(conexaoMongo))
{
    Console.WriteLine("MongoDB: Mongo__ConexaoUrl não definida. Testes de integração não executados.");
    return;
}
var antes = total;
await TestesMongo.ExecutarAsync(conexaoMongo, Conferir);
await TestesApi.ExecutarAsync(conexaoMongo, Conferir);
Console.WriteLine($"{total - antes} verificações de integração com o MongoDB aprovadas.");

// Remove bancos de teste que sobraram de execuções interrompidas ou do teste em Node.
var cliente = new MongoDB.Driver.MongoClient(conexaoMongo);
foreach (var nome in await MongoDB.Driver.IAsyncCursorExtensions.ToListAsync(await cliente.ListDatabaseNamesAsync()))
    if (nome.StartsWith("tatufit_teste_", StringComparison.Ordinal)) await cliente.DropDatabaseAsync(nome);
