'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BrandLogo } from '@pdf-platform/ui';
import { getApiBaseUrl, isServerBackendConfigured } from '../../lib/apiClient';

export default function RegisterPage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isServerBackendConfigured()) {
      setError('Account registration requires connecting the Cloud Run / Docker API backend (NEXT_PUBLIC_API_BASE_URL). Guest PDF tools remain ready immediately.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const r = await fetch(`${getApiBaseUrl()}/api/v1/auth/register`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName, email, password }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.message || 'Registration failed');
      router.push('/account');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to register');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div data-clarity-mask="true" className="mx-auto max-w-md px-4 py-12">
      <div className="rounded-2xl border border-[#EAEAEA] bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-5 flex justify-center">
          <BrandLogo size="md" priority />
        </div>
        <h1 className="text-center text-2xl font-extrabold text-[#171717]">Create Your Account</h1>
        <p className="mt-1 text-center text-xs text-[#666666]">Optional signup — public PDF workflows remain accessible without an account.</p>
        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="name" className="block text-xs font-bold text-[#171717]">Display Name</label>
            <input id="name" type="text" required value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="mt-1 w-full rounded-xl border border-[#EAEAEA] px-3 py-2.5 text-sm text-[#171717]" />
          </div>
          <div>
            <label htmlFor="email" className="block text-xs font-bold text-[#171717]">Email</label>
            <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-xl border border-[#EAEAEA] px-3 py-2.5 text-sm text-[#171717]" />
          </div>
          <div>
            <label htmlFor="password" className="block text-xs font-bold text-[#171717]">Password (min 8 chars)</label>
            <input id="password" type="password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 w-full rounded-xl border border-[#EAEAEA] px-3 py-2.5 text-sm text-[#171717]" />
          </div>
          {error && <p role="alert" className="text-xs font-semibold text-[#E5322D]">{error}</p>}
          <button type="submit" disabled={loading} className="min-h-[44px] w-full rounded-xl bg-[#E5322D] py-2.5 text-sm font-bold text-white transition hover:bg-[#C92520] disabled:opacity-50">
            {loading ? 'Creating...' : 'Sign up'}
          </button>
        </form>
        <p className="mt-4 text-center text-xs text-[#666666]">
          Already registered? <Link href="/login" className="font-bold text-[#E5322D] hover:underline">Login</Link>
        </p>
      </div>
    </div>
  );
}
