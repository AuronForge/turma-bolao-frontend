# Como contribuir

## Fluxo de trabalho

1. Atualize `develop` antes de iniciar uma história.
2. Crie uma branch `feature/<id-da-historia>-<descricao>`, usando o identificador e o nome da história correspondente.
3. Faça commits pequenos e claros; utilize prefixos como `feat:`, `fix:`, `docs:`, `test:` e `chore:`.
4. Abra um pull request para `develop`, relacionando a história e descrevendo a mudança e sua validação.
5. Use `release/<versao>` para preparar entregas e promover para `main`. Hotfix parte de `main`, com PR para `main` e PR para `develop`.
6. Use merge commit e atualize o PR aberto do mesmo trabalho.

`main` é a branch padrão. A base inicial existe em `main` e `develop`. Proteções, revisões obrigatórias e checks ainda não foram configurados; o fluxo descrito é uma orientação de trabalho.

## Validação

Execute npm ci, npm run lint, npm run typecheck, npm run test:coverage e npm run build. A cobertura exige ao menos 85% em cada métrica. A integração de cadastro está em docs/registration.md.

Mudanças funcionais devem incluir validação compatível com seus riscos. Testes e cenários E2E devem utilizar dados sintéticos e ambientes de desenvolvimento ou teste.

## Configuração

Mantenha segredos e dados reais de participantes fora do Git. Exemplos de configuração devem conter apenas valores fictícios. Atualize a documentação quando uma mudança afetar contratos, configuração ou operação.
