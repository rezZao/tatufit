# Histórico de entregas

## 17/12/2026 · Etapa 1 · Dieta geral

**Objetivo atingido** — A pessoa define suas metas de alimentação e revisa os valores de um plano importado. A aplicação mantém as refeições e o acompanhamento sem exigir dados de diabetes.

### Mudanças verificáveis

| Commit local | Conteúdo |
|---|---|
| `48d41d0` | Base independente preparada a partir da referência `ae7b53c`. Configuração de segredos por ambiente e pasta isolada para SQLite e chaves. |
| `46ac388` | Domínio, mapeamento, DTOs, endpoints, histórico e relatório atualizados. Substituição transacional do plano na mesma data. |
| `d0281ed` | Transcrição do plano alimentar, esquema e validação dos campos retornados. |
| `274e590` | Navegação, painel, gráficos e relatórios. Jejum isolado em um provedor próprio. |
| `8115567` | Metas, cadastro, conta, importação e instruções da versão Windows. |
| `30ec784` | Testes de integração reproduzíveis e provedor local simulado. |
| `6b1e0b6` | Correção do estado de revisão após salvar as metas. |
| `cf049a1` | Link de confirmação com área de toque maior em tela estreita. |
| `2ff3cfc` | Preenchimento manual em destaque, importação recolhível, validação por campo, prévia da divisão e clareza sobre dados ausentes na importação. |

Para listar os arquivos por alteração, use `git show --stat` seguido do identificador do commit. O repositório local começou sem o histórico da cópia de referência. O primeiro commit já contém o ajuste de configuração.

### Impacto sobre o TCC

- `Prescricao` passou a `PlanoAlimentar` e a declaração `ConfirmaPrescricaoProfissional` deixou de existir. Permanecem o consentimento de saúde, a autorização opcional de IA e a confirmação de envio de documento.
- Foram retirados `RegistroGlicemia`, `SituacaoGlicemia`, `ClassificarGlicemia`, `GlicemiaMin`, `GlicemiaMax`, `LembreteInsulina`, `ConfirmacaoLembrete` e os respectivos campos, telas, gráficos e rotas. A parte de jejum de `Lembretes.tsx` foi separada em `Jejum.tsx`.
- **RN08 descontinuada** por tratar da comparação de glicemia. **RN15 adaptada** ao aviso geral de acompanhamento alimentar. **RN03, RN05 e RN06 preservadas**. Os vínculos com o código estão em [REGRAS.md](REGRAS.md).
- O diagrama de entidades atualizado está em [REFERENCIA.md](../REFERENCIA.md). A documentação acadêmica externa ao repositório não foi alterada.

### Compatibilidade

| Anterior | Atual |
|---|---|
| Tela `/prescricao` | `/metas` |
| `GET` e `PUT /api/prescricao` | `GET` e `PUT /api/metas` |
| `POST /api/ia/prescricao` | `POST /api/ia/plano-alimentar` |
| `/api/glicemias` e `/api/lembretes` | Removidos |
| `temPrescricao`, `prescricao` e `prescricaoVigente` | `temPlanoAlimentar`, `planoAlimentar` e `planoAlimentarVigente` |
| Banco SQLite original | Novo arquivo `dieta/dieta.db` na pasta base, com chaves separadas e sem migração. |
| Chave em arquivo de configuração local | Variável de ambiente `IA__ChaveApi` ou `ANTHROPIC_API_KEY`. |

O frontend e a API precisam ser atualizados juntos. As contas de teste antigas permanecem na versão original. A sessão da nova versão sobrevive ao reinício quando a pasta de dados é mantida. Consulte os [resultados dos testes](VALIDACAO.md) e o [estado para continuidade](../CONTINUIDADE.md).

## Atualizações futuras

Em cada etapa, registrar data, objetivo, commits, interfaces e dados afetados, mudanças de RNs, decisões de usabilidade, validações executadas e pendências. Manter o registro anterior para permitir rastrear mudanças de escopo.
