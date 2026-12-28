# TB-US-007 — Cancelamento geral de comprovantes

No detalhe privado de `/boloes/{poolId}/participacoes/{receiptId}`, Cancelar comprovante está disponível para PENDING e CONFIRMED enquanto a conferência estiver CHECKING, inclusive quando os envios estão CLOSED. CANCELLED e conferência FINALIZED não oferecem a ação. A API integrada na TB-US-006 continua autoritativa e não é alterada nesta entrega.

O formulário exige motivo não vazio de até 2.000 caracteres e declaração manual. Revisar cancelamento apresenta identificador, participante, situação e motivo; apenas Confirmar cancelamento envia POST. Voltar à revisão não grava. Durante a revisão os campos ficam bloqueados. Cancelamento geral envia somente reason, sem marcar indevidamente uma recusa de atraso. A recusa específica de atraso mantém seu fluxo separado.

O POST usa CSRF e a X-Pool-Revision observada. Conflito ou resposta incerta mantém o motivo e bloqueia a escrita até recarregar. A recarga limpa a declaração e exige nova revisão, inclusive se outra ação confirmou o comprovante enquanto a tela estava aberta. A ação não é repetida automaticamente. Trocar de comprovante descarta o formulário anterior; não há armazenamento dos motivos no navegador.

O servidor registra cancelamento, motivo, responsável/horário, nova revisão e histórico juntos e libera somente as reservas do comprovante cancelado. Demais comprovantes, inclusive confirmados, são preservados. O resumo/PNG público permanece original, sem expor a situação privada atual. Correção exige novo envio enquanto o bolão estiver aberto; cancelamento não reabre envios nem devolve dinheiro. Finalização da composição e cálculo efetivo de elegibilidade/rateio continuam nas TB-US-008 e TB-US-009, que deverão desconsiderar CANCELLED.

Os testes da interface verificam pendente/confirmado, motivo/declaração/revisão, estados bloqueados, conflito/recarga, falha incerta, validação, expiração e separação entre recusa de atraso e cancelamento geral. Integração real no repositório E2E complementa as verificações MariaDB de concorrência, rollback e reservas já aprovadas na TB-US-006.
