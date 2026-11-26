import { createPrivateKey, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { VertexError } from '../src/llm/vertex';
import type { VertexConfig, VertexToken } from '../src/llm/vertex';

const tokenUrl = 'https://oauth2.googleapis.com/token';
const scope = 'https://www.googleapis.com/auth/cloud-platform';

export function readVertexConfig(env: NodeJS.ProcessEnv): VertexConfig {
  const project = env.GOOGLE_CLOUD_PROJECT?.trim();
  if (!project) throw new Error('GOOGLE_CLOUD_PROJECT is required when LLM_PROVIDER=vertex');
  if (!/^[a-z0-9][a-z0-9-]*$/.test(project)) throw new Error('Invalid GOOGLE_CLOUD_PROJECT');
  const location = env.GOOGLE_CLOUD_LOCATION?.trim() || 'global';
  if (!/^[a-z][a-z0-9-]{0,49}$/.test(location)) throw new Error('Invalid GOOGLE_CLOUD_LOCATION');
  const path = env.GOOGLE_APPLICATION_CREDENTIALS?.trim();
  if (!path) throw new Error('GOOGLE_APPLICATION_CREDENTIALS is required when LLM_PROVIDER=vertex');

  let contents: string;
  try {
    contents = readFileSync(path, 'utf8');
  } catch {
    throw new Error('Cannot read the service-account key file named by GOOGLE_APPLICATION_CREDENTIALS');
  }
  try {
    const key = JSON.parse(contents) as {
      type?: unknown; client_email?: unknown; private_key?: unknown; private_key_id?: unknown;
    } | null;
    if (key?.type !== 'service_account' || typeof key.client_email !== 'string' ||
      !/^[^\s@]+@[^\s@]+$/.test(key.client_email) || typeof key.private_key !== 'string' ||
      (key.private_key_id !== undefined && (typeof key.private_key_id !== 'string' || !key.private_key_id.trim()))) {
      throw new Error();
    }
    const privateKey = createPrivateKey(key.private_key);
    if (privateKey.asymmetricKeyType !== 'rsa') throw new Error();
    // Keep only the fields needed to sign assertions. The key file cannot choose the token endpoint.
    const credentials = { email: key.client_email, keyId: key.private_key_id, privateKey };
    return { project, location, createTokenSource: (fetcher) => tokenSource(credentials, fetcher) };
  } catch {
    throw new Error('Invalid service-account JSON key file named by GOOGLE_APPLICATION_CREDENTIALS');
  }
}

function encode(value: object) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function tokenSource(
  { email, keyId, privateKey }: { email: string; keyId?: string; privateKey: ReturnType<typeof createPrivateKey> },
  fetcher: typeof fetch,
) {
  let cached: (VertexToken & { refreshAt: number }) | undefined;
  let inFlight: Promise<VertexToken> | undefined;

  async function exchange() {
    try {
      const issuedAt = Math.floor(Date.now() / 1_000);
      const header = encode({ alg: 'RS256', typ: 'JWT', kid: keyId });
      const claims = encode({ iss: email, scope, aud: tokenUrl, iat: issuedAt, exp: issuedAt + 3_600 });
      const signed = header + '.' + claims;
      const signature = sign('RSA-SHA256', Buffer.from(signed), privateKey).toString('base64url');
      const response = await fetcher(tokenUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
          assertion: signed + '.' + signature,
        }),
        redirect: 'error',
        // A caller's cancellation must not abort a token exchange shared with other callers.
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) {
        void response.body?.cancel().catch(() => {});
        throw new Error();
      }
      const { access_token: token, expires_in: seconds } = await response.json();
      if (typeof token !== 'string' || !/^[A-Za-z0-9._~+/\-]+=*$/.test(token) ||
        !Number.isSafeInteger(seconds) || seconds <= 0) {
        throw new Error();
      }
      const lifetime = seconds * 1_000;
      cached = { value: token, refreshAt: Date.now() + lifetime - Math.min(60_000, lifetime / 10) };
      return cached;
    } catch {
      throw new VertexError('Vertex AI token exchange failed. Check the service account key and access to Google OAuth.');
    }
  }

  return {
    async get() {
      if (cached && Date.now() < cached.refreshAt) return cached;
      inFlight ??= exchange().finally(() => { inFlight = undefined; });
      return inFlight;
    },
    reject(token: VertexToken) {
      if (cached === token) cached = undefined;
    },
  };
}
