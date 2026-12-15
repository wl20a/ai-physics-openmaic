'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

export function PhysicsAccountForm({
  register,
  firstSetup,
}: {
  register: boolean;
  firstSetup: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const password = String(values.get('password') ?? '');
    if (register && password !== values.get('confirmation')) {
      setMessage('两次输入的密码不一致。');
      return;
    }
    setMessage('');
    setBusy(true);
    try {
      const response = await fetch('/api/physics-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: register ? 'register' : 'login',
          username: values.get('username'),
          password,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setMessage(data.error ?? '操作失败，请稍后重试。');
        return;
      }
      window.location.assign('/');
    } catch {
      setMessage('暂时无法连接工作台，请稍后重试。');
    } finally {
      setBusy(false);
    }
  }

  const label = 'block text-sm font-medium text-slate-700';
  const input =
    'mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-slate-950 outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100';
  return (
    <main className="grid min-h-svh place-items-center bg-[#eef0f7] px-5 py-10 text-slate-950">
      <section className="grid w-full max-w-[940px] overflow-hidden rounded-2xl border border-[#d9deeb] bg-white shadow-sm md:grid-cols-[1fr_1.08fr]">
        <aside className="relative flex min-h-44 flex-col justify-between overflow-hidden bg-[#172343] p-8 text-white md:min-h-[520px] md:p-11">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-36 -right-28 size-[440px] rounded-full border border-indigo-300/35 shadow-[0_0_0_26px_#98a7fb14,0_0_0_62px_#98a7fb12,0_0_0_103px_#98a7fb12]"
          />
          <div className="relative flex items-center gap-3 text-lg font-semibold">
            <img src="/ai-physics-mark.png" width="36" height="36" alt="" /> AI Physics
          </div>
          <p className="relative max-w-[15rem] text-2xl font-semibold leading-relaxed md:pb-8 md:text-3xl">
            交互实验与课堂工作台
          </p>
        </aside>
        <div className="flex flex-col justify-center px-7 py-9 sm:px-12 md:py-12">
          <h1 className="text-3xl font-semibold tracking-tight">
            {register ? '创建账号' : '登录工作台'}
          </h1>
          {firstSetup && (
            <p className="mt-3 text-sm leading-6 text-slate-600">
              首次注册的账号将接入本机已有的课堂和设置。
            </p>
          )}
          <form onSubmit={submit} className="mt-7 space-y-4">
            <label className={label}>
              用户名
              <input
                className={input}
                name="username"
                autoComplete="username"
                required
                minLength={3}
                maxLength={24}
                pattern="[A-Za-z0-9_]+"
              />
            </label>
            <label className={label}>
              密码
              <input
                className={input}
                name="password"
                type="password"
                autoComplete={register ? 'new-password' : 'current-password'}
                required
                minLength={8}
                maxLength={128}
              />
            </label>
            {register && (
              <label className={label}>
                确认密码
                <input
                  className={input}
                  name="confirmation"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  maxLength={128}
                />
              </label>
            )}
            {message && (
              <p role="alert" className="text-sm text-rose-700">
                {message}
              </p>
            )}
            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-700 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-700 disabled:opacity-60"
            >
              {busy ? '处理中…' : register ? '注册并进入工作台' : '登录'}{' '}
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </form>
          <div className="mt-5 flex flex-wrap justify-between gap-3 text-sm">
            <Link
              className="font-medium text-indigo-700 hover:underline"
              href={register ? '/login' : '/register'}
            >
              {register ? '已有账号，去登录' : '注册账号'}
            </Link>
            <Link className="text-slate-600 hover:underline" href="/about">
              关于与开源许可
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
