# Acesso e recuperação — TB-US-002

Rotas: /entrar, /conta, /recuperar e /redefinir. O token de recuperação chega no fragmento e é removido antes das chamadas. A redefinição exige clique explícito e novo login; conta não é autenticada automaticamente.

A sessão é restaurada por GET, sem registrar atividade. O navegador mantém a credencial no cookie HttpOnly/Secure; somente o token anti-CSRF permanece em memória. Cliques/teclado na página visível podem registrar atividade no máximo uma vez por minuto. Não há heartbeat, polling ou renovação além da hora absoluta.

A interface informa expiração e retorna ao login. O servidor é a autoridade dos prazos; erros 401 também encerram a sessão apresentada. Respostas antigas de restauração/atividade são ignoradas após desmontagem ou encerramento do contexto.

Solicitações de recuperação usam mensagem genérica e cooldown, com tratamento de Retry-After. A interface oferece novo link quando o anterior está ausente, inválido ou expirado. Dados e erros de senha não são persistidos no armazenamento do navegador.

Execute npm ci, npm run lint, npm run typecheck, npm run test:coverage e npm run build. A integração usa o gateway HTTPS do infra; testes de navegador ficam no repositório E2E. Não há publicação de ambiente nesta entrega. Gestão de bolões é TB-US-003.
