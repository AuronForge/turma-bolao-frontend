# Apuração e rateio — TB-US-009

Acesse Apuração e rateio na configuração/listagem ou na conferência do bolão: /boloes/{id}/apuracao. O acesso usa a sessão existente. Conferência não finalizada ou composição sem elegíveis bloqueia o formulário, mantendo o histórico consultável.

Informe manualmente as dezenas sorteadas, separadas por espaços, vírgulas ou ponto e vírgula, e o valor total em reais com vírgula decimal e sem separador de milhar. O valor é convertido para string de centavos com BigInt. A interface valida quantidade/faixa/unicidade por modalidade e identifica jogos premiados na composição para exigir valor positivo ou zero/omissão sem premiados; o servidor revalida tudo.

A declaração manual e Revisar apuração abrem uma segunda confirmação, com concurso/modalidade, composição, resultado, valor, regra e eventual apuração a substituir. Voltar à revisão não grava e limpa a declaração. Alterar campo também exige marcar novamente.

O demonstrativo /boloes/{id}/apuracoes/{apportionmentId} mostra resultado original, composição original com link, responsável/horário, pesos e parcelas por e-mail, classificações de cada jogo confirmado e resíduo separado. Formatação monetária usa inteiros exatos, inclusive o teto de 18 dígitos em centavos. Parcelas mais resíduo reconciliam o total. A participação regular do organizador já integra a lista; não há cota duplicada pelo resíduo. Jogos cancelados ficam excluídos; todos os elegíveis compartilham o total, inclusive quem não possui jogo premiado.

Histórico paginado distingue Vigente, Substituída e Invalidada. Dados da composição histórica explicam as dezenas classificadas. Correções geram outra apuração e reabertura invalida a atual preservando o histórico. Pagamentos e comunicação pelo WhatsApp são manuais.

Leituras de apuração/lista, configuração e composição exigem revisões iguais. Paginação não mistura revisões. Conflito, resposta inesperada ou falha incerta bloqueia escritas até recarregar; campos são preservados e declarações limpas. Recarregar permite conferir o histórico antes de decidir nova ação. Não há retry, polling ou armazenamento privado no navegador. Respostas após desmontagem são descartadas e 401 retorna ao acesso existente.

36 testes adicionais de interface; regressão total de 189 testes. E2E valida aplicativos reais nas três modalidades, correções, reabertura e falha de resposta após gravação real. Evidências e PRs ficam no discovery.
