'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { RefreshCw, ShieldAlert, Trash2 } from 'lucide-react';
import { getApiBaseUrl, isServerBackendConfigured } from '../../lib/apiClient';

interface AdminOverview {
  queue: { queuedCount: number; activeWorkers: number; maxConcurrentJobs: number; maxQueueDepth: number; queueDriver: string; workerHeartbeatAt: string };
  storage: { totalBytes: number; fileCount: number };
  jobTotals: Array<{ status: string; cnt: number }>;
  toolUsage: Array<{ tool_slug: string; cnt: number }>;
  tools: Array<{ slug: string; title: string; category: string; is_enabled: number; max_file_size_mb: number }>;
  settings: Array<{ key: string; value_json: string; description: string }>;
  securityEvents: Array<{ id: string; event_type: string; severity: string; request_path: string; created_at: string }>;
  auditLogs: Array<{ id: string; action: string; target_id: string; created_at: string }>;
}

export default function AdminDashboardPage() {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [retentionMinutes, setRetentionMinutes] = useState<number>(120);

  const loadData = async () => {
    setAuthError(null);
    if (!isServerBackendConfigured()) {
      setAuthError('Administrator dashboard requires the KING PDF Cloud Run / Docker API backend (NEXT_PUBLIC_API_BASE_URL).');
      return;
    }
    try {
      const r = await fetch(`${getApiBaseUrl()}/api/v1/admin/overview`, { credentials: 'include' });
      if (r.status === 401 || r.status === 403) {
        const body = await r.json();
        setAuthError(body.message || 'Administrator authentication required.');
        return;
      }
      const data = (await r.json()) as AdminOverview;
      setOverview(data);
      const ret = data.settings.find((s) => s.key === 'retention_minutes');
      if (ret) setRetentionMinutes(Number(JSON.parse(ret.value_json)));
    } catch {
      setAuthError('Unable to reach API server.');
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  if (authError) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-red-600" />
        <h1 className="mt-3 text-2xl font-bold text-slate-900">Protected Admin Area</h1>
        <p className="mt-2 text-sm text-slate-600">{authError}</p>
        <Link href="/login" className="mt-5 inline-block rounded-xl bg-[#E5322D] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#C92520]">
          Sign in with Admin Credentials
        </Link>
      </div>
    );
  }

  if (!overview) {
    return <div className="mx-auto max-w-6xl p-8 text-sm text-slate-600">Loading administrator telemetry...</div>;
  }

  return (
    <div data-clarity-mask="true" className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Platform Administration &amp; Telemetry</h1>
          <p className="text-xs text-slate-600">
            Worker Heartbeat: {overview.queue.workerHeartbeatAt} &bull; Queue Driver: {overview.queue.queueDriver}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={async () => {
              await fetch(`${getApiBaseUrl()}/api/v1/admin/retention/sweep`, { method: 'POST', credentials: 'include' });
              void loadData();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
          >
            <Trash2 className="h-3.5 w-3.5" /> Run Retention Sweep
          </button>
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#E5322D] px-4 py-2 text-xs font-bold text-white hover:bg-[#C92520]"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>
      </div>

      {/* Metrics Summary Cards */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Queue / Workers</p>
          <p className="mt-1 text-xl font-extrabold text-slate-900">
            {overview.queue.queuedCount} queued / {overview.queue.activeWorkers} active
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Private Storage</p>
          <p className="mt-1 text-xl font-extrabold text-slate-900">
            {(overview.storage.totalBytes / 1024).toFixed(1)} KB ({overview.storage.fileCount} files)
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Completed Jobs</p>
          <p className="mt-1 text-xl font-extrabold text-emerald-700">
            {overview.jobTotals.find((j) => j.status === 'completed')?.cnt ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs text-slate-500">Failed Jobs</p>
          <p className="mt-1 text-xl font-extrabold text-red-600">
            {overview.jobTotals.find((j) => j.status === 'failed')?.cnt ?? 0}
          </p>
        </div>
      </div>

      {/* Retention Settings */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-base font-bold text-slate-900">Retention Policy Setting</h2>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <input
            type="number"
            min={5}
            max={1440}
            value={retentionMinutes}
            onChange={(e) => setRetentionMinutes(Number(e.target.value))}
            className="w-32 rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
          />
          <span className="text-xs text-slate-600">minutes until auto-expiration</span>
          <button
            type="button"
            onClick={async () => {
              await fetch(`${getApiBaseUrl()}/api/v1/admin/settings`, {
                method: 'PATCH',
                credentials: 'include',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ retention_minutes: retentionMinutes }),
              });
              void loadData();
            }}
            className="rounded-xl bg-[#E5322D] px-4 py-2 text-xs font-bold text-white hover:bg-[#C92520]"
          >
            Save Retention Policy
          </button>
        </div>
      </section>

      {/* Tool Availability Matrix */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-base font-bold text-slate-900">Configurable Tool Availability ({overview.tools.length})</h2>
        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {overview.tools.map((t) => (
            <div key={t.slug} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs">
              <span className="font-semibold text-slate-800">{t.title}</span>
              <button
                type="button"
                onClick={async () => {
                  await fetch(`${getApiBaseUrl()}/api/v1/admin/tools/${t.slug}`, {
                    method: 'PATCH',
                    credentials: 'include',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ isEnabled: t.is_enabled !== 1 }),
                  });
                  void loadData();
                }}
                className={`rounded-full px-2.5 py-0.5 font-bold ${t.is_enabled === 1 ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}
              >
                {t.is_enabled === 1 ? 'Enabled' : 'Disabled'}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Security Events & Audit Trail */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-bold text-slate-900">Recent Security Events</h2>
          <ul className="mt-3 space-y-2 text-xs">
            {overview.securityEvents.length === 0 ? (
              <li className="text-slate-500">No security alerts logged.</li>
            ) : (
              overview.securityEvents.slice(0, 10).map((ev) => (
                <li key={ev.id} className="rounded-lg bg-slate-50 p-2.5">
                  <span className="font-bold text-red-700">[{ev.severity}] {ev.event_type}</span> &bull; {ev.request_path}
                </li>
              ))
            )}
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-base font-bold text-slate-900">Admin Audit Trail</h2>
          <ul className="mt-3 space-y-2 text-xs">
            {overview.auditLogs.length === 0 ? (
              <li className="text-slate-500">No admin configuration changes recorded.</li>
            ) : (
              overview.auditLogs.slice(0, 10).map((al) => (
                <li key={al.id} className="rounded-lg bg-slate-50 p-2.5">
                  <span className="font-bold text-[#171717]">{al.action}</span> &rarr; {al.target_id} ({al.created_at.slice(0, 19)})
                </li>
              ))
            )}
          </ul>
        </section>
      </div>
    </div>
  );
}
