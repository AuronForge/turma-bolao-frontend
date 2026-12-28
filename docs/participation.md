# TB-US-005 — Envio de jogos e comprovante PNG

A página pública permite informar nome, e-mail e WhatsApp com DDD sem cadastro. Seleção por dezenas nas três modalidades, até o limite configurado de um a dez jogos; validação de quantidade, repetição e total exato. A revisão antecede a confirmação. A API recalcula o valor e valida todas as regras/prazos.

Antes do primeiro POST, a aba gera UUID v4 e 32 bytes aleatórios via Web Crypto; mantém chave, segredo e corpo original somente em sessionStorage, no escopo do código público. Se não conseguir salvar a recuperação, não envia. Falha incerta mantém os mesmos dados e oferece Tentar recuperar envio, inclusive após recarregar/encerrar o bolão. Nunca pesquisa envios anteriores por e-mail. Outra aba sem esses dados não recebe o histórico de participantes.

Após o registro, a tela usa o resumo imutável do servidor e solicita o PNG separado. Falha na imagem mantém resumo/ID e Tentar gerar novamente chama somente o endpoint de imagem. A imagem é baixável e o contato para encaminhar aparece após geração; as condições públicas são atualizadas para usar o WhatsApp atual. Segredo não aparece no DOM, URL, PNG ou mensagem do WhatsApp. O encaminhamento da imagem e do pagamento é manual.

Resposta de validação/duplicidade permite corrigir explicitamente os dados. Falha de conexão, resposta inesperada ou conflito de idempotência preserva a recuperação, sem repetir com outra chave. Fazer outro envio remove a credencial anterior da aba após a orientação de guardar o PNG/ID. URLs de Blob são revogadas ao sair ou iniciar novo envio.

A aplicação não envia preço/total/situação do cliente, não autentica o participante e não consulta situação financeira atual. Descrição/instruções e preço do resumo vêm do snapshot original; contato público vem da página atual. Horários da tela seguem o navegador e o PNG declara America/Sao_Paulo.

Testes de interface cobrem revisão, validações, limites, recuperação após conexão perdida, armazenamento indisponível, falha/regeneração de imagem, contato atualizado e respostas tardias após desmontagem. Geração real, conteúdo e concorrência são também validados no backend/E2E. Conferência, cancelamento e acompanhamento posterior continuam nas próximas histórias/WhatsApp.
