# Documentação do Turma Bolão

Solução iniciada do zero, com repositórios separados de backend, frontend, infraestrutura e E2E. O [discovery](https://github.com/AuronForge/turma-bolao-discovery) concentra as decisões e o backlog. O fluxo de implementação usa `feature/* → develop → release/* → main`, com merge commit.

- [Cadastro e ativação — TB-US-001](registration.md): telas, API pela mesma origem, tratamento de erros e validação.

[Login, sessão e recuperação — TB-US-002](access.md) também estão implementados. Gestão de bolões pertence às próximas histórias. A imagem local e o pipeline de qualidade não publicam ambientes.

- [Meus bolões — TB-US-003](pools.md): listagem, configuração, histórico e revisão após conflitos.

## Apuração e rateio (TB-US-009)

[Resultado manual, demonstrativo e histórico](apportionments.md) completam as três operações restantes do domínio. Cálculo exato sobre a composição vigente, correções preservadas e invalidação por reabertura; pagamentos e comunicação manuais.

## Vercel e backend em Docker (TB-EN-006)

[Publicação do frontend e integração com a API](vercel.md): prévia inicial, configuração de origem, limites de publicação e operação com Docker/Cloudflare/Brevo.
