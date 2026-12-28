# Cadastro e ativação — TB-US-001

Telas responsivas React/TypeScript para criar conta, confirmar e-mail e reenviar ativação. Rotas / e /cadastro mostram cadastro; /ativar consome o token do fragmento apenas após clique explícito. O fragmento é removido da barra de endereço antes de qualquer chamada.

A API é relativa a /api/v1 pela mesma origem. Nenhum segredo é mantido em localStorage e não há recursos externos de terceiros. O formulário apresenta a política aprovada, trata erros de campo/rede e respeita o Retry-After informado pelo backend. O servidor continua sendo a autoridade dos limites.

## Executar e validar

Node 24: npm ci; npm run lint; npm run typecheck; npm run test:coverage; npm run build. A cobertura exige 85% em cada métrica. npm run dev executa Vite para desenvolvimento; a integração HTTPS/API é feita pelo gateway do infra.

A imagem serve o build na porta interna 3000. Para subir a solução local, usar as imagens de backend/frontend no compose.apps.yaml do infra. O fluxo de login, sessão e recuperação está em [TB-US-002](access.md); gestão de bolões pertence a TB-US-003.
