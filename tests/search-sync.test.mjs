import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { test } from 'node:test';

import syncStories from '../functions/sync-stories-with-meilisearch/src/main.js';
import syncUsers from '../functions/sync-users-with-meilisearch/src/main.js';

test('search sync uses the event action even when a document ID starts with delete', async (t) => {
  const requests = [];
  const server = createServer((req, res) => {
    requests.push(req.method);
    req.resume();
    res.writeHead(202, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ taskUid: 42 }));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  process.env.MEILISEARCH_ENDPOINT = 'http://127.0.0.1:' + server.address().port;
  process.env.MEILISEARCH_ADMIN_API_KEY = 'test';

  for (const sync of [syncStories, syncUsers]) {
    for (const action of ['create', 'update', 'delete']) {
      await sync({
        req: {
          headers: {
            'x-appwrite-trigger': 'event',
            'x-appwrite-event': 'databases.main.collections.test.documents.deleted-draft.' + action
          },
          body: { $id: 'deleted-draft' }
        },
        res: { text: (_, status) => assert.equal(status, 200) },
        log() {}
      });
    }
  }
  assert.deepEqual(requests, ['POST', 'POST', 'DELETE', 'POST', 'POST', 'DELETE']);
});
