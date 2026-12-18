import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv } from "@/lib/supabase/env";

export async function updateSession(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const searchParams = request.nextUrl.searchParams;
  const { url: supabaseUrl, publishableKey, configured } = getSupabaseEnv();

  // Prevent unhandled 500 Internal Server Error on Vercel if Environment Variables are not added yet
  if (!configured) {
    return NextResponse.next({ request });
  }

  // If Supabase redirects back to Site URL root (e.g. `/?code=...`) instead of `/auth/callback`,
  // forward the PKCE code or token_hash to `/auth/callback` automatically.
  if (
    pathname !== "/auth/callback" &&
    (searchParams.has("code") ||
      (searchParams.has("token_hash") && searchParams.has("type")))
  ) {
    const callbackUrl = request.nextUrl.clone();
    callbackUrl.pathname = "/auth/callback";
    return NextResponse.redirect(callbackUrl);
  }

  // Do not run getClaims() on /auth/callback before exchangeCodeForSession() runs:
  // an expired stale session cookie could trigger session teardown & clear PKCE verifier cookies.
  if (pathname.startsWith("/auth/callback")) {
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(supabaseUrl, publishableKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
          if (headers) {
            Object.entries(headers).forEach(([key, value]) =>
              supabaseResponse.headers.set(key, value)
            );
          }
        },
      },
    }
  );

  // Validate JWT signature via getClaims() per Supabase SSR security best practices
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;

  // If already logged in and visiting /login, send directly to /dashboard (or ?next=...)
  if (claims && pathname === "/login") {
    const nextTarget = searchParams.get("next") || "/dashboard";
    const dest = request.nextUrl.clone();
    dest.pathname = nextTarget.startsWith("/") ? nextTarget : "/dashboard";
    dest.search = "";
    return NextResponse.redirect(dest);
  }

  // Protected workspace routes require authentication;
  // /board/[id] (except /board/new) is allowed through so anonymous Visitors can open public boards.
  const requiresAuth =
    pathname.startsWith("/dashboard") || pathname === "/board/new";

  if (!claims && requiresAuth) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname + request.nextUrl.search);
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
