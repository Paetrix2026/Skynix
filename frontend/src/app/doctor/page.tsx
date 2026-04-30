'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, LockKeyhole, Stethoscope, UserRound } from 'lucide-react';

const DEMO_DOCTOR_ID = 'doc_123';
const DEMO_DOCTOR_PASSWORD = 'hackathon2026';

export default function DoctorLoginPage() {
  const router = useRouter();
  const [doctorId, setDoctorId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleLogin = () => {
    if (
      doctorId.trim() === DEMO_DOCTOR_ID &&
      password === DEMO_DOCTOR_PASSWORD
    ) {
      setError('');
      router.push('/doctor/dashboard');
      return;
    }

    setError('Invalid Credentials');
  };

  return (
    <main className="relative min-h-screen overflow-hidden bg-slate-950 px-6 py-10 text-slate-50">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.18),transparent_32%),radial-gradient(circle_at_82%_24%,rgba(34,211,238,0.16),transparent_24%),radial-gradient(circle_at_15%_100%,rgba(14,165,233,0.10),transparent_28%)]" />
        <div className="absolute -left-16 bottom-10 h-64 w-64 rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="absolute -right-10 top-16 h-64 w-64 rounded-full bg-blue-500/15 blur-3xl" />
      </div>

      <div className="relative mx-auto flex min-h-[calc(100vh-5rem)] w-full max-w-md flex-col justify-center">
        <div className="rounded-[32px] border border-slate-800 bg-slate-900/55 p-6 shadow-[0_36px_110px_-56px_rgba(59,130,246,0.35)] backdrop-blur-xl">
          <div className="space-y-6">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-sm text-slate-400 transition-colors hover:text-slate-200"
            >
              <ArrowLeft className="size-4" />
              Return to Home
            </Link>

            <div className="flex size-16 items-center justify-center rounded-2xl border border-cyan-400/20 bg-slate-950 text-cyan-300 shadow-[0_0_40px_rgba(34,211,238,0.18)]">
              <Stethoscope className="size-8" />
            </div>

            <div className="space-y-3">
              <p className="text-sm uppercase tracking-[0.28em] text-cyan-300/80">
                Provider Access
              </p>
              <h1 className="text-4xl font-semibold tracking-tight text-slate-50">
                Doctor Portal
              </h1>
              <p className="text-sm leading-7 text-slate-400">
                Sign in to review AI triage cards, launch video consultations,
                and send a live consult link back into the patient workflow.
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
            <div className="space-y-2">
              <label
                htmlFor="doctor-id"
                className="text-xs uppercase tracking-[0.24em] text-slate-500"
              >
                Doctor ID
              </label>
              <div className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-950/80 px-4 py-4">
                <UserRound className="size-4 text-slate-500" />
                <input
                  id="doctor-id"
                  type="text"
                  value={doctorId}
                  onChange={(event) => {
                    setDoctorId(event.target.value);
                    if (error) {
                      setError('');
                    }
                  }}
                  placeholder="Enter Doctor ID"
                  className="w-full bg-transparent text-base text-slate-50 outline-none placeholder:text-slate-500"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="doctor-password"
                className="text-xs uppercase tracking-[0.24em] text-slate-500"
              >
                Password
              </label>
              <div className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-950/80 px-4 py-4">
                <LockKeyhole className="size-4 text-slate-500" />
                <input
                  id="doctor-password"
                  type="password"
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (error) {
                      setError('');
                    }
                  }}
                  placeholder="Enter Password"
                  className="w-full bg-transparent text-base text-slate-50 outline-none placeholder:text-slate-500"
                />
              </div>
            </div>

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
