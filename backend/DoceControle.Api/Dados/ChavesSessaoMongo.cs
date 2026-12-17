using System.Xml.Linq;
using Microsoft.AspNetCore.DataProtection.Repositories;
using MongoDB.Bson;
using MongoDB.Driver;

namespace DoceControle.Api.Dados;

// Guarda as chaves do cookie de login no banco, para a sessão sobreviver ao reinício da hospedagem.
// As chaves ficam sem criptografia adicional, como antes na pasta local. A proteção vem do acesso ao banco.
public sealed class ChavesSessaoMongo(IMongoCollection<BsonDocument> colecao) : IXmlRepository
{
    public IReadOnlyCollection<XElement> GetAllElements() =>
        colecao.Find(FilterDefinition<BsonDocument>.Empty).ToList()
            .Select(d => XElement.Parse(d["xml"].AsString))
            .ToList();

    public void StoreElement(XElement element, string friendlyName) => Guardar(colecao, element, friendlyName);

    public static void Guardar(IMongoCollection<BsonDocument> colecao, XElement elemento, string nome) =>
        colecao.ReplaceOne(
            Builders<BsonDocument>.Filter.Eq("_id", nome),
            new BsonDocument { { "_id", nome }, { "xml", elemento.ToString(SaveOptions.DisableFormatting) } },
            new ReplaceOptions { IsUpsert = true });
}
