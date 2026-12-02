import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { RECOVERY_COOKIE } from "@/lib/password-recovery";

// 비밀번호 재설정 메일의 링크가 도착하는 곳.
// - 기본 메일 템플릿(PKCE): ?code=...            → exchangeCodeForSession
// - token_hash 템플릿:      ?token_hash=...&type=recovery → verifyOtp
// 성공하면 세션 쿠키가 심기고, 10분짜리 "재설정 허용" 쿠키와 함께
// /reset-password로 보낸다.
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");

  const supabase = await createClient();
  let ok = false;

  if (tokenHash) {
    const { error } = await supabase.auth.verifyOtp({
      type: "recovery",
      token_hash: tokenHash,
    });
    ok = !error;
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
  }

  const url = request.nextUrl.clone();
  url.search = "";

  if (!ok) {
    url.pathname = "/login/forgot";
    url.searchParams.set(
      "error",
      "링크가 만료됐거나 다른 기기·브라우저에서 열렸어요. 이 화면에서 다시 요청해주세요.",
    );
    return NextResponse.redirect(url);
  }

  const cookieStore = await cookies();
  cookieStore.set(RECOVERY_COOKIE, "1", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 10,
  });

  url.pathname = "/reset-password";
  return NextResponse.redirect(url);
}
