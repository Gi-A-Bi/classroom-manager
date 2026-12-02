"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { RECOVERY_COOKIE } from "@/lib/password-recovery";

export async function login(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    redirect("/login?error=" + encodeURIComponent("이메일과 비밀번호를 입력해주세요."));
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    redirect("/login?error=" + encodeURIComponent("이메일 또는 비밀번호가 올바르지 않습니다."));
  }

  // 마지막 사용 모드로 진입
  const { data: profile } = await supabase
    .from("profiles")
    .select("last_mode")
    .eq("id", data!.user.id)
    .single();

  revalidatePath("/", "layout");
  redirect(profile?.last_mode === "work" ? "/work" : "/dashboard");
}

export async function signup(formData: FormData) {
  const displayName = String(formData.get("display_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!displayName || !email || !password) {
    redirect("/signup?error=" + encodeURIComponent("모든 항목을 입력해주세요."));
  }
  if (password.length < 6) {
    redirect("/signup?error=" + encodeURIComponent("비밀번호는 6자 이상이어야 합니다."));
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { display_name: displayName } },
  });

  if (error) {
    const message =
      error.code === "user_already_exists"
        ? "이미 가입된 이메일입니다."
        : error.code === "over_email_send_rate_limit"
          ? "확인 메일 발송 한도에 걸렸어요. 1시간 뒤 다시 시도해주세요."
          : error.code === "email_address_invalid"
            ? "사용할 수 없는 이메일 주소예요."
            : "가입에 실패했습니다. 잠시 후 다시 시도해주세요.";
    redirect("/signup?error=" + encodeURIComponent(message));
  }

  // 이메일 확인이 켜진 환경: 가입은 됐지만 세션이 없다 → 안내 화면으로
  if (!data.session) {
    redirect(
      "/signup?notice=" +
        encodeURIComponent(
          "확인 메일을 보냈어요. 메일함에서 링크를 눌러 가입을 완료한 뒤 로그인해주세요.",
        ),
    );
  }

  revalidatePath("/", "layout");
  redirect("/dashboard");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}

// 비밀번호 재설정 메일 요청. 가입 여부를 노출하지 않도록
// 이메일이 없어도 같은 안내를 보여준다(열거 공격 방지).
export async function requestPasswordReset(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) {
    redirect("/login/forgot?error=" + encodeURIComponent("이메일을 입력해주세요."));
  }

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${proto}://${host}/auth/confirm`,
  });

  if (error?.code === "over_email_send_rate_limit") {
    redirect(
      "/login/forgot?error=" +
        encodeURIComponent("메일 발송 한도에 걸렸어요. 잠시 뒤 다시 시도해주세요."),
    );
  }

  redirect(
    "/login/forgot?notice=" +
      encodeURIComponent(
        "가입된 이메일이라면 재설정 링크를 보냈어요. 메일함을 확인해주세요.",
      ),
  );
}

// 재설정 링크를 통과한 세션에서 새 비밀번호를 정한다.
export async function updatePassword(formData: FormData) {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("password_confirm") ?? "");

  if (password.length < 6) {
    redirect(
      "/reset-password?error=" + encodeURIComponent("비밀번호는 6자 이상이어야 합니다."),
    );
  }
  if (password !== confirm) {
    redirect(
      "/reset-password?error=" + encodeURIComponent("두 비밀번호가 서로 달라요."),
    );
  }

  const cookieStore = await cookies();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || !cookieStore.get(RECOVERY_COOKIE)) {
    redirect(
      "/login/forgot?error=" +
        encodeURIComponent("재설정 시간이 지났어요. 링크를 다시 요청해주세요."),
    );
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    const message =
      error.code === "same_password"
        ? "이전과 다른 비밀번호를 입력해주세요."
        : "비밀번호 변경에 실패했습니다. 다시 시도해주세요.";
    redirect("/reset-password?error=" + encodeURIComponent(message));
  }

  cookieStore.delete(RECOVERY_COOKIE);
  revalidatePath("/", "layout");
  redirect("/dashboard");
}
