import assert from 'node:assert/strict';
import { once } from 'node:events';
import express from 'express';
import { test } from 'node:test';

test('Express 5 routes API paths before the root-and-nested SPA fallback', async (t) => {
  const app = express();
  app.get('/api/health', (_request, response) => response.status(200).send('api'));
  app.get('/{*splat}', (_request, response) => response.status(200).send('spa'));

  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));

  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const origin = `http://127.0.0.1:${address.port}`;
  const root = await fetch(origin);
  const nested = await fetch(`${origin}/jobs/example`);
  const health = await fetch(`${origin}/api/health`);

  assert.equal(await root.text(), 'spa');
  assert.equal(await nested.text(), 'spa');
  assert.equal(await health.text(), 'api');
});
