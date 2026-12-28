# TB-US-006 — Painel privado de conferência

Listagem e detalhe usam cookie de sessão e retornam somente os bolões/comprovantes do proprietário. O painel usa a revisão do cabeçalho e compara com a representação do bolão antes de apresentar ações; uma página adicional só é combinada se a revisão continuar igual. Busca por identificador é privada e limitada ao bolão.

Conferência de contato registra observação e declaração de checagem, preservando nome/e-mail/telefone originais. Não confirma pagamento. A confirmação integral pede data efetiva, declaração de checagem no banco e segunda confirmação; atraso exige aceitação explícita. Prazo permanece fixo e envios não são reabertos. Rejeitar atraso exige motivo, declaração da decisão e segunda confirmação do cancelamento. Devolução é manual.

As ações enviam Origin do navegador, CSRF e X-Pool-Revision observada. Confirmação/cancelamento concorrentes não sobrescrevem a primeira alteração. Conflito, resposta inesperada ou falha incerta pede recarregar e revisar. Textos/datas permanecem, enquanto declarações são desmarcadas para nova revisão; nenhuma ação é repetida automaticamente.

Dados e situação são do mesmo snapshot lógico de revisão; CLOSED permite conferir e FINALIZED torna a tela somente leitura. A atividade atualiza metadados da sessão após uso efetivo, sem polling/heartbeat. Expiração/401 encerra a tela autenticada. Respostas tardias são descartadas ao sair; não há armazenamento de observações/dados financeiros no navegador.

O histórico da configuração mostra identificador, observação/motivo, total integral, data do pagamento e decisões sobre atraso. Responsáveis/horários ficam registrados na API. Conferência/cancelamento não alteram o resumo/PNG original de participação. A API de cancelamento foi antecipada aqui para recusa de atraso. A interface geral de pendentes/confirmados é implementada na [TB-US-007](cancellation.md).

Testes cobrem paginação/revisões, declarações, divergência, atraso/recusa, conflitos e resposta incerta, consulta de outro proprietário, sessão, desmontagem e leitura após finalização. Ações bancárias e mensagens WhatsApp continuam manuais.
