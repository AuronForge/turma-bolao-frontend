# Turma Bolão — Frontend

Interface web para participantes e organizadores. Produto da AuronForge para gestão de bolões.

## Estado atual

Primeira entrega React/TypeScript: telas de cadastro, ativação e reenvio, integração pela API versionada e imagem local. Veja [Cadastro e ativação](docs/registration.md) e [Acesso e recuperação](docs/access.md).

## Responsabilidades previstas

- Implementar as jornadas dos participantes e dos organizadores.
- Consumir os contratos publicados pelo backend.
- Oferecer interface responsiva, acessível e com tratamento de erros.
- Manter testes de componentes e de integração da interface.

As responsabilidades orientam o escopo do repositório. A entrega atual inclui cadastro/ativação e acesso/recuperação do organizador; a configuração de bolões está na [TB-US-003](docs/pools.md), e as demais jornadas seguem no backlog.

## Repositórios da solução

| Repositório | Responsabilidade |
| --- | --- |
| [turma-bolao-backend](https://github.com/AuronForge/turma-bolao-backend) | API e regras de negócio da plataforma. |
| [turma-bolao-frontend](https://github.com/AuronForge/turma-bolao-frontend) | Interface web para participantes e organizadores. |
| [turma-bolao-infra](https://github.com/AuronForge/turma-bolao-infra) | Configuração de ambientes e operação da solução. |
| [turma-bolao-e2e](https://github.com/AuronForge/turma-bolao-e2e) | Testes ponta a ponta da solução integrada. |

## Desenvolvimento

```bash
git clone https://github.com/AuronForge/turma-bolao-frontend.git
cd turma-bolao-frontend
git switch develop
```

Instale com npm ci. Execute npm run lint, npm run typecheck, npm run test:coverage e npm run build. A integração com a API usa o gateway do infra; não há publicação automática.

## Branches

- `main`: referência estável; branch padrão do repositório.
- `develop`: integração do desenvolvimento.
- `feature/<id-da-historia>-<descricao>`: trabalho associado a uma história, criado a partir de `develop`.
- `release/<versao>`: preparação de uma entrega, quando necessária.
- `hotfix/<id>-<descricao>`: correções urgentes, quando necessárias.

O fluxo usa merge commit em todos os PRs; trabalho novo parte de `develop` e atualiza o PR aberto da mesma história. Consulte [CONTRIBUTING.md](CONTRIBUTING.md) e [docs/README.md](docs/README.md).

## Abertura e página pública (TB-US-004)

Em `/boloes/{id}`, salve e revise a configuração antes de confirmar a abertura. A API exige os campos obrigatórios e publica as condições. Após abrir, o link estável `/bolao/{publicCode}` pode ser copiado ou aberto em outra aba; se o clipboard não estiver disponível, o campo permite cópia manual.

A página pública exibe modalidade/concurso, apelido, preço exato, rateio, limite, prazos no fuso do navegador, Pix/favorecido, descrição/instruções, avisos e WhatsApp atualizado. Não restaura sessão nem consulta dados privados. O contato usa `wa.me` com DDI brasileiro quando o número salvo é nacional.

A gestão pede confirmação para o encerramento definitivo. Não permite reabrir envios. Abertura com prazo atingido publica CLOSED; o relógio local também deixa de apresentar envios abertos ao atingir o prazo, e a API continua sendo a autoridade. Use Atualizar condições para consultar alterações. Em conflito, recarregue/revise e confirme novamente, sem repetição automática.

A [participação e o comprovante PNG](docs/participation.md) foram implementados na TB-US-005. Produção ainda depende dos gates operacionais.

## Conferência de pagamentos (TB-US-006)

Acesse Conferir pagamentos na listagem/configuração do bolão ou `/boloes/{id}/participacoes`. O painel é privado, paginado e permite buscar o identificador recebido pelo WhatsApp. Mostra dados originais, jogos, total, situação e divergência, com detalhe em `/boloes/{id}/participacoes/{receiptId}`.

A confirmação exige declaração manual de recebimento integral no banco, data/hora do pagamento e revisão explícita. Divergência exige observação/conferência antes de confirmar; data posterior ao prazo exige decisão explícita de aceitação. Recusar pagamento atrasado exige motivo e confirmação do cancelamento, com eventual devolução manual. A interface geral de cancelamento é descrita na [TB-US-007](docs/cancellation.md).

A tela compara a revisão da consulta privada com a do bolão; paginação não mistura versões. Conflito ou resposta incerta exige recarga/revisão sem repetir a ação automaticamente. Os textos são preservados, mas declarações devem ser marcadas de novo após recarregar. CLOSED permite conferir; FINALIZED bloqueia alterações até reabertura. Não há conciliação bancária nem registro de parcial.

Veja [Conferência e validação](docs/payments.md).

## Cancelamento geral (TB-US-007)

No detalhe do comprovante, Cancelar comprovante permite cancelar pendentes ou confirmados com motivo obrigatório, declaração e revisão antes do POST. Funciona após encerrar envios enquanto a conferência estiver aberta. Conflito/resposta incerta exige recarregar e revisar; a declaração é limpa e o motivo é preservado. O comprovante original e os demais envios permanecem, com devolução manual. Veja [Cancelamento e validação](docs/cancellation.md).

## Conferência e composição (TB-US-008)

Acesse Conferência e composição pela configuração do bolão ou pelo painel de pagamentos. A tela lista pendências, exige encerrar envios e revisar antes de finalizar e permite consultar versões congeladas com seus participantes, comprovantes e jogos. Reabrir exige revisão explícita, invalida a apuração vigente e mantém os envios encerrados. Conflito/resposta incerta exige recarga e nova declaração, sem repetição automática. Veja [Fluxo e validação](docs/conference.md). Apuração financeira está implementada na TB-US-009.

## Apuração e rateio (TB-US-009)

[Resultado manual, demonstrativo e histórico](docs/apportionments.md) completam as três operações restantes do domínio. Cálculo exato sobre a composição vigente, correções preservadas e invalidação por reabertura; pagamentos e comunicação manuais.
