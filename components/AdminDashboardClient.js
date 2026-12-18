"use client";

import { useState, useEffect } from "react";
import {
  Users,
  BarChart3,
  ShieldAlert,
  Trash2,
  Loader2,
  Crown,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { formatDateTime, formatShortDate } from "@/lib/reportUtils";

const RISK_PILL = {
  low: "bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
  medium:
    "bg-amber-100 dark:bg-amber-500/15 text-amber-900 dark:text-amber-300",
  high: "bg-red-100 dark:bg-red-500/15 text-red-800 dark:text-red-300",
};

export default function AdminDashboardClient({ adminEmail }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    let active = true;

    async function loadAdminData() {
      try {
        const res = await fetch("/api/admin/overview", { cache: "no-store" });
        if (!active) return;
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(json.error || "Failed to load admin dashboard");
          return;
        }
        setData(json);
        setError("");
      } catch {
        if (active) setError("Network error while loading admin data.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadAdminData();
    return () => {
      active = false;
    };
  }, [refreshTick]);

  async function handleDeleteCheck(id) {
    setDeletingId(id);
    setError("");
    try {
      const res = await fetch(`/api/admin/checks/${id}`, { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Failed to delete check");
        return;
      }
      setData((prev) => {
        if (!prev) return prev;
        const removed = prev.checks.find((c) => c._id === id);
        const remainingChecks = prev.checks.filter((c) => c._id !== id);
        const newTotal = Math.max(0, prev.stats.totalChecks - 1);
        const newHigh = Math.max(
          0,
          prev.stats.highRiskChecks - (removed?.riskLevel === "high" ? 1 : 0)
        );
        return {
          ...prev,
          checks: remainingChecks,
          stats: {
            ...prev.stats,
            totalChecks: newTotal,
            highRiskChecks: newHigh,
            highRiskRate:
              newTotal > 0 ? Math.round((newHigh / newTotal) * 100) : 0,
          },
        };
      });
    } catch {
      setError("Network error while deleting check.");
    } finally {
      setDeletingId(null);
    }
  }

  if (loading && !data) {
    return (
      <div className="py-16 flex flex-col items-center justify-center text-slate-500">
        <Loader2 className="w-6 h-6 animate-spin text-indigo-600 mb-2" />
        <p className="text-sm">Loading FraudRadar Admin Panel...</p>
      </div>
    );
  }

  const stats = data?.stats || {
    totalUsers: 0,
    totalChecks: 0,
    highRiskChecks: 0,
    highRiskRate: 0,
  };
  const users = data?.users || [];
  const checks = data?.checks || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase bg-violet-100 dark:bg-violet-500/20 text-violet-700 dark:text-violet-300 mb-2">
            <Crown className="w-3.5 h-3.5" />
            Platform Admin · {adminEmail}
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            FraudRadar Admin Dashboard
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Platform-wide counts, registered users, and global scam message moderation.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            setRefreshTick((t) => t + 1);
          }}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 px-4 py-3 text-sm text-red-700 dark:text-red-300"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Platform-Wide Stats */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Total Users
              </p>
              <p className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                {stats.totalUsers}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Total Checks
              </p>
              <p className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                {stats.totalChecks}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <BarChart3 className="w-5 h-5" />
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                High-Risk Rate
              </p>
              <p className="mt-2 text-3xl font-extrabold tracking-tight text-red-600 dark:text-red-400">
                {stats.highRiskRate}%
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {stats.highRiskChecks} high-risk scams flagged
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400 flex items-center justify-center">
              <ShieldAlert className="w-5 h-5" />
            </div>
          </div>
        </div>
      </section>

      {/* Registered Users Table */}
      <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Registered Users ({users.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3 font-semibold">User ID</th>
                <th className="px-5 py-3 font-semibold">Name</th>
                <th className="px-5 py-3 font-semibold">Email</th>
                <th className="px-5 py-3 font-semibold">Login Method</th>
                <th className="px-5 py-3 font-semibold">Role</th>
                <th className="px-5 py-3 font-semibold">Joined Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {users.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-8 text-center text-slate-500 dark:text-slate-400"
                  >
                    No registered users yet.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const isGoogle = u.provider === "google";
                  return (
                    <tr
                      key={u.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-5 py-3.5 font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                        {u.userId}
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {u.name}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {u.email}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            isGoogle
                              ? "bg-sky-100 dark:bg-sky-500/15 text-sky-800 dark:text-sky-300"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                          }`}
                        >
                          {isGoogle ? "Google" : "Manual"}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold uppercase ${
                            u.role === "admin"
                              ? "bg-violet-100 dark:bg-violet-500/20 text-violet-700 dark:text-violet-300"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {formatShortDate(u.createdAt)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Global Checks Table */}
      <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            All Scam Messages Checked ({checks.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3 font-semibold">Message Text</th>
                <th className="px-5 py-3 font-semibold">Result / Score</th>
                <th className="px-5 py-3 font-semibold">User Email</th>
                <th className="px-5 py-3 font-semibold">Timestamp</th>
                <th className="px-5 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {checks.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-8 text-center text-slate-500 dark:text-slate-400"
                  >
                    No checks recorded yet.
                  </td>
                </tr>
              ) : (
                checks.map((item) => (
                  <tr
                    key={item._id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-5 py-3.5 max-w-md">
                      <p className="text-sm text-slate-800 dark:text-slate-200 line-clamp-2 break-words">
                        {item.message}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold uppercase ${
                          RISK_PILL[item.riskLevel] || RISK_PILL.medium
                        }`}
                      >
                        {item.riskLevel} · {item.riskScore}%
                      </span>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {item.userName}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {item.userEmail}
                      </p>
                      <p className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400">
                        {item.userPublicId}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatDateTime(item.createdAt)}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleDeleteCheck(item._id)}
                        disabled={deletingId === item._id}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-2.5 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/60 disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        {deletingId === item._id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
