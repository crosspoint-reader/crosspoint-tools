import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import test from 'node:test';
import { verifyGitHubSignature } from './webhook.ts';

const body = '{"ref":"refs/heads/master"}';
const good = 'sha256=' + createHmac('sha256', 'secret').update(body).digest('hex');

const verify = signature =>
  verifyGitHubSignature(
    new Request('https://example.com', {
      method: 'POST',
      body,
      headers: signature ? { 'x-hub-signature-256': signature } : {},
    }),
    'secret'
  );

test('accepts the signature GitHub sends', async () => {
  assert.deepEqual(await verify(good), { valid: true, body });
});

test('rejects wrong, malformed and missing signatures', async () => {
  const wrong = good.slice(0, -1) + (good.endsWith('0') ? '1' : '0');
  for (const signature of [wrong, good.slice(0, -2), good + '00', 'sha256=', 'x', undefined]) {
    assert.equal((await verify(signature)).valid, false, String(signature));
  }
});
