import { readFile } from 'node:fs/promises';
import path from 'node:path';
import Link from 'next/link';

export default async function AboutPhysics() {
  const license = await readFile(path.join(process.cwd(), 'LICENSE'), 'utf8');
  return (
    <main className="min-h-svh bg-[#eef0f7] px-6 py-12 text-slate-950">
      <article className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-7 sm:p-10">
        <Link href="/" className="text-sm font-medium text-indigo-700 hover:underline">
          返回工作台
        </Link>
        <h1 className="mt-6 text-3xl font-semibold">关于 AI Physics</h1>
        <p className="mt-4 leading-7 text-slate-700">
          AI Physics 基于 THU-MAIC 的 OpenMAIC 项目二次开发。原项目采用 MIT 许可证。
          <a href="https://github.com/THU-MAIC/OpenMAIC" className="ml-1 text-indigo-700 underline">
            查看上游项目
          </a>
        </p>
        <h2 className="mt-7 text-lg font-semibold">上游版权与许可声明</h2>
        <pre className="mt-3 whitespace-pre-wrap rounded-lg bg-slate-50 p-5 text-sm leading-6 text-slate-700">
          {license}
        </pre>
      </article>
    </main>
  );
}
