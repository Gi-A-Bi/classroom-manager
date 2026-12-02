import Link from "next/link";
import { Wordmark } from "@/components/Wordmark";
import { requestPasswordReset } from "../actions";

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const { error, notice } = await searchParams;

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 p-6">
      <div className="flex flex-col items-center text-center">
        <Wordmark size="sm" className="mb-3 opacity-60" />
        <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-paper-soft text-4xl ring-1 ring-line">
          🔑
        </span>
        <h1 className="mt-4 text-3xl font-display text-ink">비밀번호 찾기</h1>
        <p className="mt-2 font-hand text-lg text-ink-soft">
          가입한 이메일로 재설정 링크를 보내드려요.
        </p>
      </div>

      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {notice && (
        <p className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          {notice}
        </p>
      )}

      <form
        action={requestPasswordReset}
        className="flex flex-col gap-3 rounded-2xl border border-line bg-paper p-6"
      >
        <label className="flex flex-col gap-1 text-sm text-ink-soft">
          이메일
          <input
            type="email"
            name="email"
            required
            className="rounded-lg border border-line bg-paper-soft p-2.5 text-ink placeholder:text-ink-faint focus:border-line-strong focus:outline-none"
            placeholder="teacher@example.com"
          />
        </label>
        <button
          type="submit"
          className="mt-2 rounded-lg bg-ink p-2.5 font-medium text-paper transition-colors hover:bg-ink/85"
        >
          재설정 링크 받기
        </button>
        <p className="text-xs leading-relaxed text-ink-faint">
          아이디는 가입할 때 쓴 이메일 주소예요. 메일의 링크는 지금 쓰는 기기·브라우저에서
          열어주세요. 메일이 안 보이면 스팸함도 확인해주세요.
        </p>
      </form>

      <p className="text-center text-sm">
        <Link
          href="/login"
          className="text-ink-faint underline decoration-line-strong underline-offset-2 transition-colors hover:text-ink-soft"
        >
          ← 로그인으로
        </Link>
      </p>
    </main>
  );
}
