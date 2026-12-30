// Supabase signs session JWTs with an asymmetric key (ES256), so the proxy
// can verify them locally instead of paying an HTTPS round-trip to
// /auth/v1/user on every request. The JWKS is fetched once per process.

let keysPromise: Promise<JsonWebKey[]> | null = null;

export function getJwksKeys(): Promise<JsonWebKey[]> {
  keysPromise ??= (async () => {
    try {
      const url = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!);
      url.pathname = "/auth/v1/.well-known/jwks.json";
      const response = await fetch(url);
      if (!response.ok) return [];
      const jwks = (await response.json()) as { keys?: JsonWebKey[] };
      return jwks.keys ?? [];
    } catch {
      return [];
    }
  })();
  return keysPromise;
}
