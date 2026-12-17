import { existsSync } from 'node:fs';
import { DB_PATH, PIN, PORT } from './config';
import { lanAddresses } from './lan';
import { createApp, DIST } from './routes';

const { server } = createApp({ dbPath: DB_PATH, pin: PIN });

server.listen(PORT, '0.0.0.0', () => {
  const addresses = lanAddresses();
  for (const host of addresses.length ? addresses : ['localhost']) {
    console.log(`Admin:   http://${host}:${PORT}/admin`);
    console.log(`Display: http://${host}:${PORT}/display`);
  }
  if (!existsSync(DIST)) {
    console.log('No built client in dist/. Run `npm run build`, or use the Vite URL (port 5173) in dev.');
  }
});
