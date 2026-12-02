/**
 * A fake of Resend's send-email API for the tests (started by the global setup). The test
 * server points RESEND_API_URL here, so no real email is ever sent.
 *
 *   POST /emails             -> { id } (needs the fake API key); 500 while failing is on
 *   GET  /__test/emails      -> { data: [{ id, headers, body }] } every email received
 *   POST /__test/fail        -> { fail: boolean }: makes /emails answer 500 (or stop doing it)
 */
import { createServer, type Server } from 'node:http';
import { FAKE_RESEND, FAKE_RESEND_PORT } from './fixtures';

type ReceivedEmail = {
  id: string;
  headers: Record<string, string | string[] | undefined>;
  body: Record<string, unknown>;
};

export const startFakeResend = () =>
  new Promise<Server>((resolve, reject) => {
    const emails: ReceivedEmail[] = [];
    let failing = false;

    const server = createServer((req, res) => {
      const send = (status: number, body: unknown) => {
        res.writeHead(status, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(body));
      };
      const readBody = (then: (body: Record<string, unknown>) => void) => {
        let raw = '';
        req.on('data', (chunk) => (raw += chunk));
        req.on('end', () => then(raw ? JSON.parse(raw) : {}));
      };

      if (req.method === 'GET' && req.url === '/__test/emails') {
        return send(200, { data: emails });
      }

      if (req.method === 'POST' && req.url === '/__test/fail') {
        return readBody((body) => {
          failing = Boolean(body.fail);
          send(200, { data: { failing } });
        });
      }

      if (req.method === 'POST' && req.url === '/emails') {
        if (req.headers.authorization !== `Bearer ${FAKE_RESEND.apiKey}`) {
          return send(401, { statusCode: 401, name: 'validation_error', message: 'API key is invalid' });
        }
        if (failing) {
          return send(500, { statusCode: 500, name: 'application_error', message: 'Fake failure' });
        }
        return readBody((body) => {
          const id = `fake-email-${emails.length + 1}`;
          emails.push({ id, headers: req.headers, body });
          send(200, { id });
        });
      }

      send(404, { message: 'not found' });
    });

    server.once('error', reject);
    server.listen(FAKE_RESEND_PORT, () => resolve(server));
  });
