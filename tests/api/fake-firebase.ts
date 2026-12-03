/**
 * A fake of Google's public keys for Firebase ID tokens (started by the global setup). The test
 * server points FIREBASE_JWKS_URL here, so tokens are verified without the network.
 *
 *   GET /jwks -> { keys: [publicJwk] }
 */
import { createServer, type Server } from 'node:http';
import type { JWK } from 'jose';
import { FAKE_FIREBASE_PORT } from './fixtures';

export const startFakeFirebase = (publicJwk: JWK) =>
  new Promise<Server>((resolve, reject) => {
    const server = createServer((req, res) => {
      if (req.method === 'GET' && req.url === '/jwks') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'max-age=300' });
        res.end(JSON.stringify({ keys: [publicJwk] }));
        return;
      }
      res.writeHead(404).end();
    });
    server.once('error', reject);
    server.listen(FAKE_FIREBASE_PORT, () => resolve(server));
  });
