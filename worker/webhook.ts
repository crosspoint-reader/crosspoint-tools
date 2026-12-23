import type { Env, GitHubPushEvent } from './types';

export async function verifyGitHubSignature(
  request: Request,
  secret: string
): Promise<{ valid: boolean; body: string }> {
  const signature = request.headers.get('x-hub-signature-256');
  if (!signature) return { valid: false, body: '' };

  const body = await request.text();
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify']
  );
  const hex = /^sha256=([0-9a-f]{64})$/.exec(signature)?.[1];
  if (!hex) return { valid: false, body };

  // verify() compares the HMAC in constant time.
  const sig = Uint8Array.from(hex.match(/../g)!, b => parseInt(b, 16));
  const valid = await crypto.subtle.verify('HMAC', key, sig, new TextEncoder().encode(body));
  return { valid, body };
}

export function isPushToMaster(event: GitHubPushEvent, branch: string): boolean {
  return event.ref === `refs/heads/${branch}`;
}
