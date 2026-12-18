"use client";

import { useState, useEffect } from "react";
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
} from "lucide-react";

const RISK_STYLES = {
  low: {
    label: "Low Risk",
    cardBg: "bg-green-50 border-green-200",
    headerBg: "bg-green-100/70 border-green-200",
    badge: "bg-green-600 text-white",
    pill: "bg-green-100 text-green-800 border-green-200",
    titleText: "text-green-900",
    accentText: "text-green-800",
    adviceBg: "bg-white/80 border-green-200",
    Icon: ShieldCheck,
    iconColor: "text-green-600",
  },
  medium: {
    label: "Medium Risk",
    cardBg: "bg-yellow-50 border-yellow-300",
    headerBg: "bg-yellow-100/70 border-yellow-200",
    badge: "bg-yellow-500 text-yellow-950",
    pill: "bg-yellow-100 text-yellow-900 border-yellow-300",
    titleText: "text-yellow-950",
    accentText: "text-yellow-900",
    adviceBg: "bg-white/80 border-yellow-200",
    Icon: ShieldQuestion,
    iconColor: "text-yellow-600",
  },
  high: {
    label: "High Risk",
    cardBg: "bg-red-50 border-red-200",
    headerBg: "bg-red-100/70 border-red-200",
    badge: "bg-red-600 text-white",
    pill: "bg-red-100 text-red-800 border-red-200",
    titleText: "text-red-900",
    accentText: "text-red-800",
    adviceBg: "bg-white/80 border-red-200",
    Icon: ShieldAlert,
    iconColor: "text-red-600",
  },
};

const SAMPLE_SCAM_MESSAGE =
  "URGENT: Your bank account has been temporarily suspended due to unusual activity. Verify your identity within 2 hours at http://secure-bank-verify-login.xyz/confirm or your funds will be frozen.";

function formatTimestamp(dateValue) {
  if (!dateValue) return "";
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(dateValue));
  } catch {
    return "";
  }
}

export default function HomePage() {
  const [checks, setChecks] = useState([]);
  const [selectedCheck, setSelectedCheck] = useState(null);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const [message, setMessage] = useState("");
  const [checkError, setCheckError] = useState("");
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadRecentChecks() {
      try {
        const res = await fetch("/api/checks", { cache: "no-store" });
        if (!active || !res.ok) return;

        const data = await res.json();
        if (!active) return;

        const list = Array.isArray(data.checks) ? data.checks : [];
        setChecks(list);
        setSelectedCheck(list[0] || null);
      } catch {
        // Keep empty list if history cannot load
      } finally {
        if (active) {
          setLoadingHistory(false);
        }
      }
    }

    loadRecentChecks();
    return () => {
      active = false;
    };
  }, []);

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
        body: JSON.stringify({ message: trimmed }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCheckError(data.error || "Could not analyze this message.");
        return;
      }

      setChecks((prev) => [data, ...prev].slice(0, 20));
      setSelectedCheck(data);
      setMessage("");
    } catch {
      setCheckError("Network error while checking message. Please try again.");
    } finally {
      setChecking(false);
    }
  }

  const activeRisk =
    selectedCheck && RISK_STYLES[selectedCheck.riskLevel]
      ? RISK_STYLES[selectedCheck.riskLevel]
      : null;
  const trimmedLen = message.trim().length;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-10 bg-white/90 backdrop-blur border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-indigo-600 text-white shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 truncate">
                Scam Message Checker
              </h1>
              <p className="hidden sm:block text-xs text-slate-500">
                Instant AI phishing &amp; fraud detector
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-200 px-3 py-1 text-xs font-medium text-indigo-700">
            <Sparkles className="w-3.5 h-3.5" />
            AI Powered
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Input + Active Result */}
          <div className="lg:col-span-7 space-y-6">
            {/* Message Input Card */}
            <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
                    Analyze a Suspicious Message
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500">
                    Paste any text message, email, or DM (10–3,000 characters).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMessage(SAMPLE_SCAM_MESSAGE);
                    setCheckError("");
                  }}
                  disabled={checking}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Try sample
                </button>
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
                    className="w-full rounded-xl border border-slate-300 bg-slate-50/50 p-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 resize-y"
                  />
                  <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
                    <span>
                      {trimmedLen < 10
                        ? `Minimum 10 characters (${Math.max(0, 10 - trimmedLen)} more needed)`
                        : "Ready to analyze"}
                    </span>
                    <span
                      className={
                        trimmedLen > 2800 ? "text-amber-600 font-medium" : ""
                      }
                    >
                      {message.length} / 3,000
                    </span>
                  </div>
                </div>

                {checkError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-xl bg-red-50 border border-red-200 px-3.5 py-3 text-sm text-red-700"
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
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                      Clear
                    </button>
                  )}

                  <button
                    type="submit"
                    disabled={checking || trimmedLen < 10}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    {checking ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Analyzing Message...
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

            {/* Risk Level Result Card */}
            {selectedCheck && activeRisk ? (
              <section
                className={`rounded-2xl border shadow-sm overflow-hidden ${activeRisk.cardBg}`}
              >
                <div
                  className={`px-5 sm:px-6 py-4 border-b flex flex-wrap items-center justify-between gap-3 ${activeRisk.headerBg}`}
                >
                  <div className="flex items-center gap-3">
                    <activeRisk.Icon
                      className={`w-7 h-7 shrink-0 ${activeRisk.iconColor}`}
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className={`text-lg font-extrabold tracking-tight ${activeRisk.titleText}`}>
                          Analysis Result
                        </h3>
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wide ${activeRisk.badge}`}
                        >
                          {activeRisk.label}
                        </span>
                      </div>
                      {selectedCheck.createdAt && (
                        <p className="text-xs text-slate-600 mt-0.5 flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          Checked {formatTimestamp(selectedCheck.createdAt)}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="p-5 sm:p-6 space-y-5">
                  {/* Analyzed Message Excerpt */}
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                      Checked Message
                    </h4>
                    <p className="text-sm text-slate-800 bg-white/75 border border-slate-200/80 rounded-xl p-3.5 whitespace-pre-wrap break-words">
                      {selectedCheck.message}
                    </p>
                  </div>

                  {/* Reasons */}
                  <div>
                    <h4
                      className={`text-sm font-semibold mb-2 flex items-center gap-1.5 ${activeRisk.accentText}`}
                    >
                      <Info className="w-4 h-4" />
                      Key Reasons
                    </h4>
                    <ul className="space-y-2">
                      {(selectedCheck.reasons || []).map((reason, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2.5 text-sm text-slate-800"
                        >
                          <CheckCircle2
                            className={`w-4 h-4 mt-0.5 shrink-0 ${activeRisk.iconColor}`}
                          />
                          <span>{reason}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Advice */}
                  <div className={`rounded-xl border p-4 ${activeRisk.adviceBg}`}>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                      Recommended Advice
                    </h4>
                    <p className="text-sm text-slate-800 leading-relaxed">
                      {selectedCheck.advice}
                    </p>
                  </div>
                </div>
              </section>
            ) : (
              <section className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-8 text-center">
                <Shield className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                <h3 className="text-sm font-bold tracking-tight text-slate-700">
                  No analysis selected yet
                </h3>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  Submit a message above to see its color-coded risk level, key warning signs, and recommended next steps.
                </p>
              </section>
            )}
          </div>

          {/* Right Column: Recent History List */}
          <aside className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-indigo-600" />
                <h2 className="text-base font-bold tracking-tight text-slate-900">
                  Recent Checks
                </h2>
              </div>
              <span className="text-xs font-medium text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-full">
                {checks.length} {checks.length === 1 ? "check" : "checks"}
              </span>
            </div>

            {loadingHistory ? (
              <div className="p-8 flex flex-col items-center justify-center text-slate-500">
                <Loader2 className="w-5 h-5 animate-spin text-indigo-600 mb-2" />
                <p className="text-xs">Loading recent checks...</p>
              </div>
            ) : checks.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm font-medium text-slate-600">
                  No checks yet
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  The latest 20 scam checks will appear here.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 max-h-[640px] overflow-y-auto">
                {checks.map((item) => {
                  const style = RISK_STYLES[item.riskLevel] || RISK_STYLES.medium;
                  const isSelected = selectedCheck?._id === item._id;
                  return (
                    <li key={item._id}>
                      <button
                        type="button"
                        onClick={() => setSelectedCheck(item)}
                        className={`w-full text-left px-5 py-3.5 transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-indigo-50/70 border-l-4 border-l-indigo-600"
                            : "hover:bg-slate-50 border-l-4 border-l-transparent"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border ${style.pill}`}
                          >
                            <style.Icon className="w-3 h-3" />
                            {style.label}
                          </span>
                          <span className="text-xs text-slate-400 shrink-0">
                            {formatTimestamp(item.createdAt)}
                          </span>
                        </div>
                        <p className="text-sm text-slate-700 line-clamp-2 break-words">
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
      </main>
    </div>
  );
}
