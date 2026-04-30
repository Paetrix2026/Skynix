'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';

const DUMMY_PASSCODE = 'ASHA2026';

export default function AshaPage() {
  const router = useRouter();
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');

  const handleLogin = () => {
    if (passcode.trim() === DUMMY_PASSCODE) {
      setError('');
      router.push('/asha/dashboard');
      return;
    }

    setError('Invalid Credentials');
  };

  return (
    <main className="relative min-h-screen overflow-hidden bg-slate-950 px-6 py-10 text-slate-50">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(34,211,238,0.18),transparent_32%),radial-gradient(circle_at_82%_24%,rgba(59,130,246,0.14),transparent_24%),radial-gradient(circle_at_15%_100%,rgba(14,165,233,0.10),transparent_28%)]" />
        <div className="absolute -left-16 bottom-10 h-64 w-64 rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="absolute -right-10 top-16 h-64 w-64 rounded-full bg-blue-500/15 blur-3xl" />
      </div>

      <div className="relative mx-auto flex min-h-[calc(100vh-5rem)] w-full max-w-md flex-col justify-center gap-6">
        <div className="rounded-[32px] border border-slate-800 bg-slate-900/55 p-6 shadow-[0_36px_110px_-56px_rgba(34,211,238,0.35)] backdrop-blur-xl">
          <div className="space-y-6">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-sm text-slate-400 transition-colors hover:text-slate-200"
            >
              <ArrowLeft className="size-4" />
              Return to Home
            </Link>

            <div className="flex size-16 items-center justify-center rounded-2xl border border-cyan-400/20 bg-slate-950 text-cyan-300 shadow-[0_0_40px_rgba(34,211,238,0.18)]">
              <ShieldCheck className="size-8" />
            </div>

            <div className="space-y-3">
              <p className="text-sm uppercase tracking-[0.28em] text-cyan-300/80">
                Protected Access
              </p>
              <h1 className="text-4xl font-semibold tracking-tight text-slate-50">
                ASHA Secure Portal
              </h1>
              <p className="text-sm leading-7 text-slate-400">
                Sign in with your worker passcode to review triage queues,
                coordinate field responses, and update the pharmacy radar.
              </p>
            </div>
          </div>

          <form
            className="mt-8 space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              handleLogin();
            }}
          >
            <label
              htmlFor="asha-passcode"
              className="text-xs uppercase tracking-[0.24em] text-slate-500"
            >
              Enter Health Worker ID / Passcode
            </label>
            <input
              id="asha-passcode"
              type="password"
              value={passcode}
              onChange={(event) => {
                setPasscode(event.target.value);
                if (error) {
                  setError('');
                }
              }}
              placeholder="Enter Health Worker ID / Passcode"
              className="w-full rounded-2xl border border-slate-800 bg-slate-950/80 px-4 py-4 text-base text-slate-50 outline-none transition-colors placeholder:text-slate-500 focus:border-cyan-400/60"
            />

            {error ? <p className="text-sm font-medium text-rose-300">{error}</p> : null}

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-cyan-400 px-5 py-4 text-base font-semibold text-slate-950 transition-all duration-200 hover:-translate-y-0.5 hover:bg-cyan-300"
            >
              Login
              <ArrowRight className="size-4" />
            </button>
          </form>

          <div className="mt-8 border-t border-white/5 pt-5">
            <Link
              href="/"
              className="text-sm text-slate-400 transition-colors hover:text-slate-200"
            >
              Return to Home
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
