# Frontend no Vercel e backend em Docker — TB-EN-006

O frontend será hospedado no Vercel. Backend e MariaDB serão executados por Docker Compose primeiro no notebook Windows do responsável e depois em outro computador. Cloudflare Tunnel fará o acesso HTTPS à API quando configurado. A chave da Brevo pertence somente ao backend em execução.

## Configuração do frontend

- Framework: Vite. Node.js 24. Instalação: `npm ci`. Build: `npm run build`. Saída: `dist`.
- A configuração programática `vercel.mjs` permite prévia visual sem endereço de API.
- As rotas de cadastro, ativação, acesso, recuperação, bolões e página pública abrem diretamente a aplicação. API, assets e caminhos desconhecidos não caem no fallback HTML.
- Ao obter o endereço HTTPS da API, configure **TB_API_ORIGIN** no ambiente correspondente do projeto Vercel, sem barra final ou caminho. É endereço de infraestrutura, não segredo.
- O encaminhamento é restrito a `/api/v1/:path*`. O frontend preserva chamadas e cookies pela mesma origem. Não são adicionados CORS amplo, credenciais ao navegador ou transporte de e-mail ao Vercel.
- A configuração recusa preparação de produção sem a origem da API. Uma prévia sem API serve para revisar as telas; cadastro, login e e-mails ainda não podem ser qualificados.
- Não configurar BREVO_API_KEY no Vercel, em VITE_* ou no build do frontend.

## Publicação e integração

Os deployments automáticos por push estão desativados em `git.deploymentEnabled`. A publicação inicial é uma prévia manual de um commit identificado; não certifica homologação nem promove produção. O fluxo feature → develop → release → main e os controles de promoção continuam aplicáveis.

O deploy Vercel precisa ser associado ao commit exato revisado. A infraestrutura ainda precisa registrar o ID e o conteúdo estático homologado do frontend para aplicar o controle de mesma combinação antes da produção; a imagem Docker do frontend continua disponível para testes isolados, mas não substitui essa evidência do Vercel. Essa adaptação permanece no TB-EN-006.

Antes de integrar:
1. Definir o hostname HTTPS da API no Cloudflare Tunnel e apontá-lo ao gateway do Compose.
2. Definir APP_ORIGIN no backend com a origem HTTPS exata do frontend escolhido.
3. Configurar TB_API_ORIGIN no ambiente correspondente do Vercel e criar uma nova prévia.
4. Conferir encaminhamento, cookies Secure/HttpOnly, Origin, CSRF, cabeçalhos de revisão e PNG, sem cache de respostas privadas.
5. Qualificar homologação com SMTP/Mailpit e dados sintéticos. A Brevo real continua restrita ao ambiente de produção e aos testes operacionais autorizados.

## Brevo e transferência de computador

A autenticação local já foi confirmada pelo responsável com HTTP 200. Na execução em Docker, a origem a autorizar é o IP público de saída efetivo dessa máquina/rede. O Vercel e o GitHub não enviam o e-mail. Cloudflare Tunnel não fixa o IP das chamadas de saída para a Brevo.

Ao transferir o backend, transportar a configuração por canal seguro, restaurar o banco a partir de backup verificado e preservar chaves e volumes necessários. Usar as mesmas imagens identificadas e migrações compatíveis. Revisar o túnel e a autorização do novo IP. Clonar os repositórios não transfere os dados dos volumes Docker.

Docker/Compose foram confirmados como disponíveis no notebook. Domínio/túnel, Compose de operação, instalação, recuperação medida e entrega real dos e-mails ainda estão pendentes. Os comandos locais existentes mantêm captura Mailpit; não substituir APP_ENV=local por production no Compose de desenvolvimento.

Referências: [configuração programática](https://vercel.com/docs/project-configuration/vercel-ts), [rewrites](https://vercel.com/docs/rewrites), [publicação automática por Git](https://vercel.com/docs/project-configuration/git-configuration), [segurança por IP da Brevo](https://developers.brevo.com/docs/ip-security).
