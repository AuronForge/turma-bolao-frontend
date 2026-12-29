# TB-US-008 — Conferência e composição

Em `/boloes/{poolId}/conferencia`, a tela distingue encerramento dos envios e finalização da conferência. Configuração/encerramento e pagamentos possuem links próprios. A lista de pendências liga cada identificador ao detalhe privado para confirmação/cancelamento. Páginas adicionais de comprovantes devem ser verificadas antes da revisão; o servidor sempre revalida ausência de pendências na transação.

Finalizar exige CLOSED, CHECKING e nenhuma pendência, declaração manual e revisão explícita. O POST usa a revisão observada. A resposta mostra a versão congelada e mantém pagamentos/cancelamentos bloqueados até reabertura. Versão sem participantes elegíveis é permitida e sinaliza bloqueio do cálculo financeiro.

O histórico de versões é paginado; `/boloes/{poolId}/composicoes/{version}` permite abrir uma versão diretamente. Exibe participantes, e-mails agrupados, jogos confirmados por pessoa, IDs dos comprovantes, jogos originais e cancelados excluídos. A regra de rateio é a congelada, e uma versão histórica é distinguida da vigente. Os dados vêm do snapshot, não de consulta aos comprovantes mutáveis.

Reabrir exige declaração e revisão dos efeitos: versões anteriores preservadas, apuração vigente invalidada, nova finalização/apuração necessárias e envios mantidos CLOSED. Não há edição de uma composição finalizada nem reabertura dos envios.

Leituras combinadas devem ter a mesma X-Pool-Revision da configuração; paginação exige a revisão inicial. Conflito, resposta malformada ou falha incerta bloqueia ações até recarregar. As declarações são limpas e nenhuma escrita é repetida automaticamente. As respostas tardias são descartadas ao sair. Sessão/atividade continuam no controle existente, sem polling ou armazenamento dos dados privados no navegador.

Composição/rateio não são a mesma etapa: esta entrega congela a base válida e permite correções versionadas. Registro de resultado, classificação de premiação e cálculo financeiro continuam na TB-US-009.
