// Supabase signs session JWTs with an asymmetric key (ES256), so the proxy
// can verify them locally instead of paying an HTTPS round-trip to
// /auth/v1/user on every request. The JWKS is fetched once per process.

// Matches @supabase/auth-js's JWK shape accepted by getClaims({ keys }).
type JwkKey = {
  kty: string;
  key_ops: string[];
  alg?: string;
  kid?: string;
  [key: string]: unknown;
};

let keysPromise: Promise<JwkKey[]> | null = null;

export function getJwksKeys(): Promise<JwkKey[]> {
  keysPromise ??= (async () => {
    try {
      const url = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!);
      url.pathname = "/auth/v1/.well-known/jwks.json";
      const response = await fetch(url);
      if (!response.ok) return [];
      const jwks = (await response.json()) as { keys?: JwkKey[] };
      return jwks.keys ?? [];
    } catch {
      return [];
    }
  })();
  return keysPromise;
}
