"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function ResetForm() {
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [ok, setOk] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const res = await fetch("/api/auth/reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, password }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setMessage(data.error || "Couldn't reset that password.");
      return;
    }
    setOk(true);
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#0c1c33] px-4">
      <form onSubmit={submit} className="w-full max-w-md rounded-[28px] bg-page p-8">
        <img src="/logo.png" alt="Captain G's" className="mx-auto mb-3 w-48" />
        <h1 className="text-center font-serif text-3xl font-bold text-navy">Choose a new password</h1>
        {ok ? (
          <Link href="/staff" className="mt-6 block text-center font-bold text-royal">
            Password saved. Sign in.
          </Link>
        ) : (
          <>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="At least 8 characters"
              className="mt-6 w-full rounded-2xl border border-amber-300/60 px-4 py-3"
            />
            {message && <p className="mt-3 text-sm font-semibold text-fire">{message}</p>}
            <button className="mt-4 w-full rounded-full bg-navy py-3 font-bold text-amber-300">Save password</button>
          </>
        )}
      </form>
    </main>
  );
}

export default function ResetPage() {
  return (
    <Suspense>
      <ResetForm />
    </Suspense>
  );
}
