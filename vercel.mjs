import process from 'node:process';
import { URL } from 'node:url';

const apiOrigin = process.env.TB_API_ORIGIN ?? '';
if (apiOrigin) {
  let valid = false;
  try {
    const url = new URL(apiOrigin);
    valid = url.protocol === 'https:' && url.origin === apiOrigin && !url.username && !url.password;
  } catch { /* Reject malformed origins without printing their contents. */ }
  if (!valid) throw new Error('TB_API_ORIGIN deve ser uma origem HTTPS sem caminho, credenciais ou barra final.');
}
if (process.env.VERCEL_ENV === 'production' && !apiOrigin) {
  throw new Error('Configure TB_API_ORIGIN antes de preparar a publicação de produção.');
}

// The browser keeps same-origin API requests and host-only session cookies.
export const config = {
  framework: 'vite',
  installCommand: 'npm ci',
  buildCommand: 'npm run build',
  outputDirectory: 'dist',
  git: { deploymentEnabled: false },
  rewrites: [
    ...(apiOrigin ? [{
      source: '/api/v1/:path*',
      destination: apiOrigin + '/api/v1/:path*'
    }] : []),
    ...['/cadastro', '/ativar', '/entrar', '/conta', '/recuperar', '/redefinir', '/boloes/:path*', '/bolao/:path*']
      .map(source => ({ source, destination: '/index.html' }))
  ],
  headers: [
    { source: '/:path*', headers: [
      { key: 'Referrer-Policy', value: 'no-referrer' },
      { key: 'X-Content-Type-Options', value: 'nosniff' }
    ] },
    { source: '/api/v1/:path*', headers: [{ key: 'Cache-Control', value: 'no-store' }] }
  ]
};
