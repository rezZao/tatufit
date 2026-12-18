# TatuFit · orientações para continuidade

Comece por [CONTINUIDADE.md](CONTINUIDADE.md). O [README](README.md) explica como iniciar o site e [REFERENCIA.md](REFERENCIA.md) localiza o código. Confira o estado do Git e respeite alterações já existentes na pasta.

- Trabalhe em português, com rotas em português e identificadores C# sem acentos.
- Siga a etapa aprovada por Lucas. Peça a decisão dele antes de definir regras funcionais pendentes. Melhorias de usabilidade dentro do escopo estão autorizadas.
- Preserve login por cookie, consentimentos, cota da IA, confirmação de documentos, aviso de orientação e rastreabilidade das regras herdadas do TCC. Não versione segredos, dados pessoais ou strings de conexão.
- Antes de entregar uma mudança que colete, guarde, mostre ou envie dados pessoais ou de saúde, siga o roteiro de [docs/LGPD.md](docs/LGPD.md) e mantenha os cabeçalhos de segurança iguais em `Servicos/Seguranca.cs` e `frontend/vercel.json`.
- Faça commits pequenos no repositório de trabalho. Ao concluir uma etapa, execute `dotnet build`, `npm --prefix frontend run build` e os testes aplicáveis descritos em [docs/VALIDACAO.md](docs/VALIDACAO.md).
- Documente as mudanças, decisões, RNs, resultados e limitações no repositório. Atualize o ponto de retomada e o histórico para que outro chat consiga continuar. No resumo ao usuário, destaque RNs modificadas e validações que não foram realizadas.
