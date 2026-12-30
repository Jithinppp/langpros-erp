import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { areaFromPath } from "@/lib/area";
import { featureForPath } from "@/lib/features";
import { homeFor } from "@/lib/roles";

// Optimistic auth check: refresh the session and redirect unauthenticated
// users away from /inv. The secure role check happens close to the data (RLS).
export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const area = areaFromPath(path);

  let response = NextResponse.next({ request });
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
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          authHeaders = headers ?? {};
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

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

  if (isProtected && !user) {
    return redirectTo("/login");
  }

  // Feature switches and the admin gate run for every protected page/action.
  // RLS is still the security boundary for the data itself.
  if (user && isProtected) {
    const { data: profileRow } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();
    const role = profileRow?.role ?? null;
    if (!role) {
      return redirectTo("/login");
    }
    if (path.startsWith("/admin")) {
      if (role !== "ADMIN") {
        return redirectTo(homeFor(role));
      }
    } else if (role !== "ADMIN") {
      const feature = featureForPath(path);
      if (feature) {
        const { data: disabled } = await supabase
          .from("role_features")
          .select("feature")
          .eq("role", role)
          .eq("feature", feature)
          .eq("enabled", false)
          .maybeSingle();
        if (disabled) {
          return redirectTo("/no-access", `?feature=${feature}`);
        }
      }
    }
  }

  // Server components and server actions read the area from this request
  // header. Rebuild the response so the header is forwarded, and keep any
  // Set-Cookie headers the Supabase client refreshed above.
  const requestHeaders = new Headers(request.headers);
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
