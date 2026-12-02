/**
 * A fake of Wompi's transactions API for the tests (started by the global setup). The test
 * server points WOMPI_API_URL here. Tests register transactions with POST /__test/transactions.
 *
 *   GET  /v1/transactions/:id           -> { data: transaction } | 404
 *   GET  /v1/transactions?reference=x   -> { data: [transactions] } (needs the private key)
 *   POST /__test/transactions           -> stores (or replaces, by id) a transaction
 */
import { createServer, type Server } from 'node:http';
import { FAKE_WOMPI, FAKE_WOMPI_PORT } from './fixtures';

type Transaction = { id: string; reference: string; [key: string]: unknown };

export const startFakeWompi = () =>
  new Promise<Server>((resolve, reject) => {
    const transactions = new Map<string, Transaction>();

    const server = createServer((req, res) => {
      const url = new URL(req.url ?? '/', `http://localhost:${FAKE_WOMPI_PORT}`);
      const send = (status: number, body: unknown) => {
        res.writeHead(status, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(body));
      };

      if (req.method === 'POST' && url.pathname === '/__test/transactions') {
        let raw = '';
        req.on('data', (chunk) => (raw += chunk));
        req.on('end', () => {
          const transaction = JSON.parse(raw) as Transaction;
          transactions.set(transaction.id, transaction);
          send(201, { data: transaction });
        });
        return;
      }

      if (req.method === 'GET' && url.pathname === '/v1/transactions') {
        if (req.headers.authorization !== `Bearer ${FAKE_WOMPI.privateKey}`) {
          return send(401, { error: { type: 'INVALID_ACCESS_TOKEN' } });
        }
        const reference = url.searchParams.get('reference');
        return send(200, {
          data: [...transactions.values()].filter((item) => item.reference === reference),
        });
      }

      const match = url.pathname.match(/^\/v1\/transactions\/(.+)$/);
      if (req.method === 'GET' && match) {
        const transaction = transactions.get(decodeURIComponent(match[1]));
        return transaction ? send(200, { data: transaction }) : send(404, { error: { type: 'NOT_FOUND_ERROR' } });
      }

      send(404, { error: 'not found' });
    });

    server.once('error', reject);
    server.listen(FAKE_WOMPI_PORT, () => resolve(server));
  });
