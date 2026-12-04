'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { getApiBaseUrl, isServerBackendConfigured } from '../../lib/apiClient';

interface AccountData {
  authenticated: boolean;
  user?: { email: string; displayName: string; role: string; planSlug: string };
  recentJobs?: Array<{ id: string; tool_slug: string; status: string; queued_at: string }>;
}

export default function AccountPage() {
  const [data, setData] = useState<AccountData | null>(null);

  useEffect(() => {
    if (!isServerBackendConfigured()) {
      setData({ authenticated: false });
      return;
    }
    fetch(`${getApiBaseUrl()}/api/v1/auth/me`, { credentials: 'include' })
      .then((r) => r.json())
      .then(setData)
      .catch(() => setData({ authenticated: false }));
  }, []);

  if (!data) return <div className="mx-auto max-w-4xl p-8 text-sm text-slate-600">Loading workspace...</div>;
  if (!data.authenticated || !data.user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Guest Session Active</h1>
        <p className="mt-2 text-sm text-slate-600">Sign in to inspect your personal recent job history and saved defaults.</p>
        <Link href="/login" className="mt-4 inline-block rounded-xl bg-[#E5322D] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#C92520]">
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div data-clarity-mask="true" className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{data.user.displayName}</h1>
          <p className="text-sm text-slate-600">
            {data.user.email} &bull; Role: <strong>{data.user.role}</strong> &bull; Tier: <strong>{data.user.planSlug}</strong>
          </p>
        </div>
        <button
          type="button"
          onClick={async () => {
            await fetch(`${getApiBaseUrl()}/api/v1/auth/logout`, { method: 'POST', credentials: 'include' });
            window.location.href = '/';
          }}
          className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
        >
          Sign Out
        </button>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">Recent Processing History</h2>
        {!data.recentJobs?.length ? (
          <p className="mt-2 text-xs text-slate-500">No jobs recorded under this account yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4">Job ID</th>
                  <th className="py-2 pr-4">Tool</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2">Queued</th>
                </tr>
              </thead>
              <tbody>
                {data.recentJobs.map((j) => (
                  <tr key={j.id} className="border-b border-slate-100">
                    <td className="py-2 pr-4 font-mono">{j.id.slice(0, 8)}</td>
                    <td className="py-2 pr-4 font-semibold">{j.tool_slug}</td>
                    <td className="py-2 pr-4">{j.status}</td>
                    <td className="py-2 text-slate-500">{j.queued_at}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
