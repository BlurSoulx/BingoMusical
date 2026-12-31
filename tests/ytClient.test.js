import test from 'node:test';
import assert from 'node:assert/strict';
import { whenReady, prepare } from '../src/services/ytClient.js';

test('comunica el fallo del servidor sin seguir esperando', async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () => Response.json({ ready: [], failed: [{ id: 'abc123', error: 'rechazado' }], pending: [] });
    assert.deepEqual(await whenReady('abc123'), { state: 'failed', error: 'rechazado' });
    globalThis.fetch = async () => { throw new Error('sin conexión'); };
    assert.deepEqual(await whenReady('abc123'), { state: 'connection' });
    assert.equal(await prepare(['abc123']), null);
  } finally {
    globalThis.fetch = original;
  }
});

test('detecta audio listo y cancelación', async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () => Response.json({ ready: ['abc123'], failed: [], pending: [] });
    assert.deepEqual(await whenReady('abc123'), { state: 'ready' });
    assert.deepEqual(await whenReady('abc123', { isCurrent: () => false }), { state: 'cancelled' });
  } finally {
    globalThis.fetch = original;
  }
});
