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
