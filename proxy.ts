import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { areaFromPath } from "@/lib/area";

// Optimistic auth check: refresh the session and redirect unauthenticated
// users away from /inv. The secure role check happens close to the data (RLS).
export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const area = areaFromPath(path);

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Every role's home; a logged-out visit belongs on the login page,
  // not on "no access".
  const isProtected = ["/inv", "/pm", "/tech", "/projects"].some((prefix) =>
    path.startsWith(prefix),
  );

  if (isProtected && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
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
  return next;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
