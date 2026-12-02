import { createApp } from './app.js';
import { database } from './db/database.js';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const production = process.env.NODE_ENV === 'production';
const staticDirectory = production ? fileURLToPath(new URL('../../frontend/dist/', import.meta.url)) : undefined;
if (production && (!existsSync(new URL('../../frontend/dist/index.html', import.meta.url)) || process.env.DB_MODE !== 'hosted-demo')) {
  console.error('Production requires the frontend build and DB_MODE=hosted-demo. Local database settings are not accepted.');
  process.exit(1);
}
const app = createApp({ staticDirectory });
const port = Number(process.env.PORT ?? 3086);
const host = production ? '0.0.0.0' : '127.0.0.1';

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('PORT must be an integer between 1 and 65535.');
  process.exit(1);
}


const server = app.listen(port, host, () => {
  console.log(`Merchant Profitability Intelligence API: http://${host}:${port}`);
});

server.on('error', (error) => {
  console.error(error.code === 'EADDRINUSE'
    ? `Port ${port} is already in use. Choose another PORT in backend/.env and update frontend/.env API_PROXY_TARGET.`
    : `Backend failed to start: ${error.message}`);
  process.exit(1);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(async () => { await database.close(); process.exit(0); });
    setTimeout(() => process.exit(1), 5000).unref();
  });
}
