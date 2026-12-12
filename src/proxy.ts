import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { defaultLocale, isLocale } from "@/i18n/config";
import { KEEP_COOKIE, SESSION_COOKIE_OPTIONS, sessionCookie } from "@/lib/env";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

function pickLocale(req: NextRequest) {
  const saved = req.cookies.get("locale")?.value;
  if (saved && isLocale(saved)) return saved;
  const accept = req.headers.get("accept-language") ?? "";
  return accept.toLowerCase().startsWith("en") ? "en" : defaultLocale;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const first = pathname.split("/")[1];

  // 1) Locale prefix
  if (!first || !isLocale(first)) {
    const url = request.nextUrl.clone();
    url.pathname = `/${pickLocale(request)}${pathname === "/" ? "" : pathname}`;
    return NextResponse.redirect(url);
  }

  let response = NextResponse.next({ request });

  // 2) Keep the Supabase session fresh (only once Supabase is configured)
  if (supabaseUrl && supabaseKey) {
    // "remember me" unticked: refreshed login cookies stay browser-session cookies
    const keep = request.cookies.get(KEEP_COOKIE)?.value !== "0";
    const supabase = createServerClient(supabaseUrl, supabaseKey, {
      cookieOptions: SESSION_COOKIE_OPTIONS,
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (toSet) => {
          toSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, sessionCookie(options, keep)));
        },
      },
    });
    const { data } = await supabase.auth.getClaims();
    const isProtected = /^\/(ar|en)\/(app|admin|editor)(\/|$)/.test(pathname);
    if (isProtected && !data?.claims) {
      const url = request.nextUrl.clone();
      url.pathname = `/${first}/login`;
      url.search = "";
      return NextResponse.redirect(url);
    }
  }

  if (request.cookies.get("locale")?.value !== first) {
    response.cookies.set("locale", first, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next|api|favicon.ico|icon|apple-icon|manifest.webmanifest|.*\\.[\\w]+$).*)"],
};
