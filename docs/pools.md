# Meus bolões — TB-US-003

Rotas privadas /boloes, /boloes/novo e /boloes/{poolId}, acessíveis pelo link Meus bolões na conta. Listagem paginada, rascunhos incompletos, formulário completo e histórico privado.

O preço é apresentado em reais e enviado em centavos exatos usando inteiros, sem ponto flutuante. Datas são apresentadas no fuso do navegador e enviadas com offset/UTC. PATCH envia somente os campos alterados, evitando truncar datas não editadas.

A gravação envia o ETag recebido em If-Match. Em 412/428, mantém o formulário e bloqueia a gravação até recarregar a versão atual. O recarregamento incorpora os campos atualizados por outra aba e preserva somente os campos alterados pela pessoa que continuem editáveis. Condições que ficaram fixas após a abertura são recarregadas do servidor. Exige revisão e nova confirmação; não repete automaticamente a escrita.

Campos fixos são bloqueados após abertura, inclusive prazo vencido/encerrado para prorrogação. Backend continua sendo a autoridade das regras. A abertura e a página pública são TB-US-004; esta história entrega a configuração e o histórico.

A sessão usa o contexto seguro existente. Depois de uso efetivo do domínio, GET da sessão sincroniza seus prazos na interface sem registrar atividade adicional; não há polling. Erros 401 retornam ao login. As leituras/escritas de domínio são autenticadas no servidor.

Validação: npm ci, npm run lint, npm run typecheck, npm run test:coverage e npm run build. O gate permanece em 85% para cada métrica. Smoke com aplicação real está no repositório E2E, por combinação imutável.
