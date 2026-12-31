import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { areaFromPath } from "@/lib/area";
import { featureForPath } from "@/lib/features";
import { homeFor } from "@/lib/roles";
import { AUTH_IDENTITY_HEADERS } from "@/lib/auth-context";
import { getJwksKeys } from "@/lib/supabase/jwks";

// Optimistic auth check: verify the session JWT locally (no HTTPS round-trip
// to Supabase Auth), redirect unauthenticated users away from protected
// areas, and stamp the verified identity onto request headers so pages,
// layouts and server actions read the role with zero database calls. The
// secure role check happens close to the data (RLS).

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const area = areaFromPath(path);

  // Identity headers are server-stamped only: drop whatever the client sent
  // before anything reads them.
  const requestHeaders = new Headers(request.headers);
  for (const header of AUTH_IDENTITY_HEADERS) requestHeaders.delete(header);

  let response = NextResponse.next({ request: { headers: requestHeaders } });
  let authHeaders: Record<string, string> = {};

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: {
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
      },
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request: { headers: requestHeaders } });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          authHeaders = headers ?? {};
        },
      },
    },
  );

  // Local ES256 verification with the cached JWKS; the SDK falls back to a
  // server-side getUser() when verification is impossible (e.g. HS256 keys).
  let userId: string | null = null;
  const { data: claimsData } = await supabase.auth.getClaims(undefined, {
    keys: await getJwksKeys(),
  });
  if (claimsData?.claims) {
    userId = claimsData.claims.sub;
  } else {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    userId = user?.id ?? null;
  }

  // Every role's home; a logged-out visit belongs on the login page,
  // not on "no access".
  const isProtected = ["/inv", "/pm", "/tech", "/projects", "/admin"].some(
    (prefix) => path.startsWith(prefix),
  );

  const redirectTo = (pathname: string, search = "") => {
    const url = request.nextUrl.clone();
    url.pathname = pathname;
    url.search = search;
    return NextResponse.redirect(url);
  };

  if (isProtected && !userId) {
    return redirectTo("/login");
  }

  // The role lives in the database and is read per request, so a demoted or
  // disabled account loses access on its next request even while its JWT is
  // still valid. RLS is still the security boundary for the data itself.
  if (userId && isProtected) {
    const { data: profileRow } = await supabase
      .from("profiles")
      .select("role, full_name, created_at")
      .eq("id", userId)
      .single();
    const role = profileRow?.role ?? null;
    if (!role) {
      return redirectTo("/login");
    }
    if (path.startsWith("/admin")) {
      if (role !== "ADMIN") {
        return redirectTo(homeFor(role));
      }
    } else {
      // One query serves both the path guard and the nav's feature switches;
      // a missing table or error keeps every feature on, as before.
      const { data: disabledRows } =
        role === "ADMIN"
          ? { data: [] }
          : await supabase
              .from("role_features")
              .select("feature")
              .eq("role", role)
              .eq("enabled", false);
      const disabledFeatures = (disabledRows ?? []).map((row) => row.feature);
      const feature = featureForPath(path);
      if (role !== "ADMIN" && feature && disabledFeatures.includes(feature)) {
        return redirectTo("/no-access", `?feature=${feature}`);
      }
      if (disabledFeatures.length > 0) {
        requestHeaders.set(
          "x-features-off",
          disabledFeatures.join(","),
        );
      }
    }
    requestHeaders.set("x-uid", userId);
    requestHeaders.set("x-role", role);
    if (profileRow?.full_name) {
      requestHeaders.set("x-full-name", profileRow.full_name);
    }
    if (profileRow?.created_at) {
      requestHeaders.set("x-created-at", profileRow.created_at);
    }
    if (claimsData?.claims && "email" in claimsData.claims) {
      const email = (claimsData.claims as { email?: string }).email;
      if (email) requestHeaders.set("x-email", email);
    }
  }

  // Server components and server actions read the area and identity from
  // these request headers. Rebuild the response so the headers are forwarded,
  // and keep any Set-Cookie headers the Supabase client refreshed above.
  requestHeaders.set("x-area", area);
  const next = NextResponse.next({ request: { headers: requestHeaders } });
  const responseHeaders = response.headers as Headers & {
    getSetCookie?: () => string[];
  };
  const setCookies = responseHeaders.getSetCookie?.() ?? [];
  if (setCookies.length > 0) {
    setCookies.forEach((cookie) => next.headers.append("set-cookie", cookie));
  } else {
    const cookie = response.headers.get("set-cookie");
    if (cookie) next.headers.set("set-cookie", cookie);
  }
  for (const [key, value] of Object.entries(authHeaders)) {
    next.headers.set(key, value);
  }
  return next;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
