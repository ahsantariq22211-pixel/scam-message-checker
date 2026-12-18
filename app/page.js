"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  Shield,
  ShieldCheck,
  ShieldAlert,
  ShieldQuestion,
  Loader2,
  Send,
  History,
  AlertCircle,
  CheckCircle2,
  Info,
  Clock,
  Sparkles,
  Trash2,
  Copy,
  Check,
  Download,
  FileJson,
  Activity,
  BarChart3,
  Globe,
  ArrowRight,
} from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import {
  formatDateTime,
  formatRelativeTime,
  getScoreColorClasses,
  formatAnalysisReportText,
  downloadAnalysisFile,
} from "@/lib/reportUtils";

const RISK_STYLES = {
  low: {
    label: "Low Risk",
    cardBg:
      "bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-900/60",
    headerBg:
      "bg-emerald-100/70 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-900/60",
    badge: "bg-emerald-600 text-white",
    pill: "bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60",
    titleText: "text-emerald-950 dark:text-emerald-200",
    accentText: "text-emerald-800 dark:text-emerald-300",
    adviceBg:
      "bg-white/90 dark:bg-slate-900/80 border-emerald-200 dark:border-emerald-900/60",
    Icon: ShieldCheck,
    iconColor: "text-emerald-600 dark:text-emerald-400",
  },
  medium: {
    label: "Medium Risk",
    cardBg:
      "bg-amber-50/70 dark:bg-amber-950/25 border-amber-200 dark:border-amber-900/60",
    headerBg:
      "bg-amber-100/70 dark:bg-amber-950/50 border-amber-200 dark:border-amber-900/60",
    badge: "bg-amber-500 text-amber-950",
    pill: "bg-amber-100 dark:bg-amber-500/15 text-amber-900 dark:text-amber-300 border-amber-200 dark:border-amber-800/60",
    titleText: "text-amber-950 dark:text-amber-200",
    accentText: "text-amber-900 dark:text-amber-300",
    adviceBg:
      "bg-white/90 dark:bg-slate-900/80 border-amber-200 dark:border-amber-900/60",
    Icon: ShieldQuestion,
    iconColor: "text-amber-600 dark:text-amber-400",
  },
  high: {
    label: "High Risk",
    cardBg:
      "bg-red-50/70 dark:bg-red-950/25 border-red-200 dark:border-red-900/60",
    headerBg:
      "bg-red-100/70 dark:bg-red-950/50 border-red-200 dark:border-red-900/60",
    badge: "bg-red-600 text-white",
    pill: "bg-red-100 dark:bg-red-500/15 text-red-800 dark:text-red-300 border-red-200 dark:border-red-800/60",
    titleText: "text-red-950 dark:text-red-200",
    accentText: "text-red-800 dark:text-red-300",
    adviceBg:
      "bg-white/90 dark:bg-slate-900/80 border-red-200 dark:border-red-900/60",
    Icon: ShieldAlert,
    iconColor: "text-red-600 dark:text-red-400",
  },
};

const SAMPLE_SCAM_MESSAGE =
  "URGENT: Your bank account has been temporarily suspended due to unusual activity. Verify your identity within 2 hours at http://secure-bank-verify-login.xyz/confirm or your funds will be frozen.";

export default function ScannerDashboardPage() {
  const { status } = useSession();
  const { prefs, setPrefs } = useTheme();

  const [checks, setChecks] = useState([]);
  const [stats, setStats] = useState({
    totalChecks: 0,
    highRiskCount: 0,
    safeCount: 0,
    mediumCount: 0,
    todayCount: 0,
    lastCheckedAt: null,
  });
  const [selectedCheck, setSelectedCheck] = useState(null);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const [message, setMessage] = useState("");
  const [checkError, setCheckError] = useState("");
  const [checking, setChecking] = useState(false);
  const [copiedReport, setCopiedReport] = useState(false);

  // Sync user's DB preferences when signed in
  useEffect(() => {
    if (status !== "authenticated") return;
    let active = true;
    async function syncPrefs() {
      try {
        const res = await fetch("/api/user/settings", { cache: "no-store" });
        if (!active || !res.ok) return;
        const data = await res.json();
        if (active && data?.user?.preferences) {
          setPrefs({
            autoSave: data.user.preferences.autoSave,
            language: data.user.preferences.language,
          });
        }
      } catch {
        // Ignore network errors
      }
    }
    syncPrefs();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  // Load checks & stats
  useEffect(() => {
    if (status === "loading") return;
    let active = true;

    async function loadDashboard() {
      try {
        const res = await fetch("/api/checks?limit=20", { cache: "no-store" });
        if (!active || !res.ok) return;
        const data = await res.json();
        if (!active) return;

        const list = Array.isArray(data.checks) ? data.checks : [];
        setChecks(list);
        if (data.stats) {
          setStats(data.stats);
        }
        setSelectedCheck((prev) => {
          if (prev && list.some((item) => item._id === prev._id)) return prev;
          return list[0] || null;
        });
      } catch {
        // Keep current UI state on error
      } finally {
        if (active) setLoadingHistory(false);
      }
    }

    loadDashboard();
    return () => {
      active = false;
    };
  }, [status]);

  async function handleCheckMessage(e) {
    e.preventDefault();
    setCheckError("");

    const trimmed = message.trim();
    if (trimmed.length < 10) {
      setCheckError("Please enter at least 10 characters to analyze.");
      return;
    }
    if (trimmed.length > 3000) {
      setCheckError("Message cannot exceed 3,000 characters.");
      return;
    }

    setChecking(true);
    try {
      const res = await fetch("/api/checks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          language: prefs.language,
          save: prefs.autoSave,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCheckError(data.error || "Could not analyze this message.");
        return;
      }

      setSelectedCheck(data);
      if (data.saved !== false) {
        setChecks((prev) => [data, ...prev].slice(0, 20));
        setStats((prev) => ({
          totalChecks: prev.totalChecks + 1,
          highRiskCount:
            prev.highRiskCount + (data.riskLevel === "high" ? 1 : 0),
          safeCount: prev.safeCount + (data.riskLevel === "low" ? 1 : 0),
          mediumCount: prev.mediumCount + (data.riskLevel === "medium" ? 1 : 0),
          todayCount: prev.todayCount + 1,
          lastCheckedAt: data.createdAt || new Date().toISOString(),
        }));
      }
      setMessage("");
    } catch {
      setCheckError("Network error while checking message. Please try again.");
    } finally {
      setChecking(false);
    }
  }

  async function handleCopyReport(check) {
    try {
      await navigator.clipboard.writeText(formatAnalysisReportText(check));
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  }

  const activeRisk =
    selectedCheck && RISK_STYLES[selectedCheck.riskLevel]
      ? RISK_STYLES[selectedCheck.riskLevel]
      : null;
  const activeScore =
    typeof selectedCheck?.riskScore === "number"
      ? selectedCheck.riskScore
      : selectedCheck?.riskLevel === "high"
        ? 88
        : selectedCheck?.riskLevel === "medium"
          ? 55
          : 15;
  const scoreColors = getScoreColorClasses(activeScore);
  const trimmedLen = message.trim().length;

  const statCards = [
    {
      label: "Total Messages Checked",
      value: stats.totalChecks,
      sub: "All scanned messages",
      icon: BarChart3,
      iconBg:
        "bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400",
    },
    {
      label: "High-Risk Scams Detected",
      value: stats.highRiskCount,
      sub:
        stats.totalChecks > 0
          ? `${Math.round((stats.highRiskCount / stats.totalChecks) * 100)}% of checks`
          : "0% of checks",
      icon: ShieldAlert,
      iconBg: "bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400",
    },
    {
      label: "Safe Messages",
      value: stats.safeCount,
      sub: `${stats.mediumCount} medium-risk`,
      icon: ShieldCheck,
      iconBg:
        "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
    },
    {
      label: "Your Recent Activity",
      value: `${stats.todayCount} today`,
      sub: stats.lastCheckedAt
        ? `Last scan ${formatRelativeTime(stats.lastCheckedAt)}`
        : "Ready for first scan",
      icon: Activity,
      iconBg:
        "bg-violet-50 dark:bg-violet-500/15 text-violet-600 dark:text-violet-400",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Overview Stats Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700 transition-all"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {card.label}
                  </p>
                  <p className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                    {card.value}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {card.sub}
                  </p>
                </div>
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${card.iconBg}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Main Scanner + History Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Input + Result */}
        <div className="lg:col-span-7 space-y-6">
          {/* Message Input Card */}
          <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                  AI Scam Message Scanner
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  Paste any SMS, WhatsApp text, email, or DM for instant FraudRadar risk scoring.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setPrefs({
                      language:
                        prefs.language === "en" ? "roman-urdu" : "en",
                    })
                  }
                  title="Switch analysis language"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5 text-indigo-500" />
                  {prefs.language === "roman-urdu" ? "Roman Urdu" : "English"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMessage(SAMPLE_SCAM_MESSAGE);
                    setCheckError("");
                  }}
                  disabled={checking}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-500/15 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Try sample
                </button>
              </div>
            </div>

            <form onSubmit={handleCheckMessage} className="space-y-4">
              <div>
                <textarea
                  rows={6}
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    if (checkError) setCheckError("");
                  }}
                  maxLength={3000}
                  placeholder="Paste the suspicious message here..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 p-3.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-y transition-colors"
                />
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <div className="flex items-center gap-2">
                    <span>
                      {trimmedLen < 10
                        ? `Minimum 10 characters (${Math.max(0, 10 - trimmedLen)} more needed)`
                        : "Ready to scan"}
                    </span>
                    {!prefs.autoSave && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 font-medium">
                        Auto-save off
                      </span>
                    )}
                  </div>
                  <span
                    className={
                      trimmedLen > 2800
                        ? "text-amber-600 dark:text-amber-400 font-semibold"
                        : ""
                    }
                  >
                    {message.length} / 3,000
                  </span>
                </div>
              </div>

              {checkError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 px-3.5 py-3 text-sm text-red-700 dark:text-red-300"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{checkError}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2.5">
                {message.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setMessage("");
                      setCheckError("");
                    }}
                    disabled={checking}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    Clear
                  </button>
                )}

                <button
                  type="submit"
                  disabled={checking || trimmedLen < 10}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-indigo-600/20 hover:from-indigo-700 hover:to-violet-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60 disabled:cursor-not-allowed transition-all cursor-pointer"
                >
                  {checking ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Scanning with FraudRadar AI...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      Check Message
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>

          {/* Risk Level & Score Result Card */}
          {selectedCheck && activeRisk ? (
            <section
              className={`rounded-2xl border shadow-xs overflow-hidden transition-all ${activeRisk.cardBg}`}
            >
              <div
                className={`px-5 sm:px-6 py-4 border-b flex flex-wrap items-center justify-between gap-3 ${activeRisk.headerBg}`}
              >
                <div className="flex items-center gap-3">
                  <activeRisk.Icon
                    className={`w-7 h-7 shrink-0 ${activeRisk.iconColor}`}
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3
                        className={`text-lg font-extrabold tracking-tight ${activeRisk.titleText}`}
                      >
                        Analysis Report
                      </h3>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wide ${activeRisk.badge}`}
                      >
                        {activeRisk.label}
                      </span>
                      {selectedCheck.saved === false && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          Not saved
                        </span>
                      )}
                    </div>
                    {selectedCheck.createdAt && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {formatDateTime(selectedCheck.createdAt)}
                      </p>
                    )}
                  </div>
                </div>

                {/* Copy & Export Buttons */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCopyReport(selectedCheck)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300/80 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    {copiedReport ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy Report
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadAnalysisFile(selectedCheck, "txt")}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300/80 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    TXT
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadAnalysisFile(selectedCheck, "json")}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300/80 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 px-2.5 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <FileJson className="w-3.5 h-3.5" />
                    JSON
                  </button>
                </div>
              </div>

              <div className="p-5 sm:p-6 space-y-5">
                {/* Scam Risk Score Meter (0-100%) */}
                <div className="rounded-xl bg-white/85 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 p-4">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Scam Risk Score Meter
                    </span>
                    <span
                      className={`text-lg font-extrabold tracking-tight ${scoreColors.text}`}
                    >
                      {activeScore}%
                    </span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${scoreColors.bar}`}
                      style={{ width: `${Math.max(4, Math.min(100, activeScore))}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex justify-between text-[11px] text-slate-400 dark:text-slate-500 font-medium">
                    <span>0% Safe</span>
                    <span>50% Suspicious</span>
                    <span>100% Critical Scam</span>
                  </div>
                </div>

                {/* Checked Message */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                    Checked Message
                  </h4>
                  <p className="text-sm text-slate-800 dark:text-slate-200 bg-white/85 dark:bg-slate-900/75 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3.5 whitespace-pre-wrap break-words">
                    {selectedCheck.message}
                  </p>
                </div>

                {/* Warning Signs / Reasons */}
                <div>
                  <h4
                    className={`text-sm font-bold mb-2 flex items-center gap-1.5 ${activeRisk.accentText}`}
                  >
                    <Info className="w-4 h-4" />
                    Warning Signs &amp; Reasons
                  </h4>
                  <ul className="space-y-2">
                    {(selectedCheck.reasons || []).map((reason, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 text-sm text-slate-800 dark:text-slate-200"
                      >
                        <CheckCircle2
                          className={`w-4 h-4 mt-0.5 shrink-0 ${activeRisk.iconColor}`}
                        />
                        <span>{reason}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Recommended Advice */}
                <div className={`rounded-xl border p-4 ${activeRisk.adviceBg}`}>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                    Recommended Advice
                  </h4>
                  <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                    {selectedCheck.advice}
                  </p>
                </div>
              </div>
            </section>
          ) : (
            <section className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-900/50 p-10 text-center">
              <Shield className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
              <h3 className="text-sm font-bold tracking-tight text-slate-700 dark:text-slate-300">
                No analysis selected yet
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                Submit a message above to view its 0–100% Scam Risk Score Meter, warning signs, and downloadable report.
              </p>
            </section>
          )}
        </div>

        {/* Right Column: Recent Activity */}
        <aside className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <h2 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
                Recent Scans
              </h2>
            </div>
            <Link
              href="/history"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              View all
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loadingHistory ? (
            <div className="p-8 flex flex-col items-center justify-center text-slate-500 dark:text-slate-400">
              <Loader2 className="w-5 h-5 animate-spin text-indigo-600 mb-2" />
              <p className="text-xs">Loading recent scans...</p>
            </div>
          ) : checks.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                No scans yet
              </p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                Your recent message analyses will appear here.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[680px] overflow-y-auto">
              {checks.map((item) => {
                const style = RISK_STYLES[item.riskLevel] || RISK_STYLES.medium;
                const isSelected = selectedCheck?._id === item._id;
                const score =
                  typeof item.riskScore === "number"
                    ? item.riskScore
                    : item.riskLevel === "high"
                      ? 88
                      : item.riskLevel === "medium"
                        ? 55
                        : 15;
                return (
                  <li key={item._id}>
                    <button
                      type="button"
                      onClick={() => setSelectedCheck(item)}
                      className={`w-full text-left px-5 py-3.5 transition-colors cursor-pointer ${
                        isSelected
                          ? "bg-indigo-50/80 dark:bg-indigo-500/10 border-l-4 border-l-indigo-600"
                          : "hover:bg-slate-50 dark:hover:bg-slate-800/50 border-l-4 border-l-transparent"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border ${style.pill}`}
                          >
                            <style.Icon className="w-3 h-3" />
                            {style.label}
                          </span>
                          <span className="text-xs font-bold text-slate-600 dark:text-slate-400">
                            {score}%
                          </span>
                        </div>
                        <span className="text-xs text-slate-400 dark:text-slate-500 shrink-0">
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </div>
                      <p className="text-sm text-slate-700 dark:text-slate-300 line-clamp-2 break-words">
                        {item.message}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
