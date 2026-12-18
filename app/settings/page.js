"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  User,
  Copy,
  Check,
  Sun,
  Moon,
  Save,
  Trash2,
  Loader2,
  Crown,
  Settings,
  LogIn,
  Globe,
  Database,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";
import { formatShortDate } from "@/lib/reportUtils";

export default function SettingsPage() {
  const { data: session, status } = useSession();
  const { theme, setTheme, prefs, setPrefs } = useTheme();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [autoSave, setAutoSave] = useState(prefs.autoSave);
  const [language, setLanguage] = useState(prefs.language);

  const [copiedId, setCopiedId] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [clearMessage, setClearMessage] = useState("");

  useEffect(() => {
    if (status !== "authenticated") return;
    let active = true;

    async function loadProfile() {
      try {
        const res = await fetch("/api/user/settings", { cache: "no-store" });
        if (!active || !res.ok) return;
        const data = await res.json();
        if (!active || !data?.user) return;
        setProfile(data.user);
        const dbAutoSave = data.user.preferences?.autoSave ?? true;
        const dbLanguage = data.user.preferences?.language || "en";
        setAutoSave(dbAutoSave);
        setLanguage(dbLanguage);
        setPrefs({ autoSave: dbAutoSave, language: dbLanguage });
      } catch {
        // Keep defaults
      } finally {
        if (active) setLoading(false);
      }
    }

    loadProfile();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  async function handleCopyUserId() {
    const uid = profile?.userId || session?.user?.userId;
    if (!uid) return;
    try {
      await navigator.clipboard.writeText(uid);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  }

  async function handleSavePreferences(e) {
    e.preventDefault();
    setSaving(true);
    setSaveMessage("");
    setErrorMessage("");

    try {
      const res = await fetch("/api/user/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          preferences: {
            autoSave,
            language,
            theme,
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(data.error || "Could not save preferences.");
        return;
      }
      setPrefs({ autoSave, language });
      setSaveMessage("Preferences saved successfully.");
      setTimeout(() => setSaveMessage(""), 3000);
    } catch {
      setErrorMessage("Network error while saving preferences.");
    } finally {
      setSaving(false);
    }
  }

  async function handleClearHistory() {
    setClearing(true);
    setClearMessage("");
    setErrorMessage("");
    try {
      const res = await fetch("/api/checks", { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMessage(data.error || "Failed to clear history.");
        return;
      }
      setClearMessage(
        `Cleared ${data.deletedCount ?? 0} saved check${
          data.deletedCount === 1 ? "" : "s"
        } from your history.`
      );
      setConfirmClear(false);
    } catch {
      setErrorMessage("Network error while clearing history.");
    } finally {
      setClearing(false);
    }
  }

  if (status === "loading" || (status === "authenticated" && loading)) {
    return (
      <div className="py-16 flex flex-col items-center justify-center text-slate-500">
        <Loader2 className="w-6 h-6 animate-spin text-indigo-600 mb-2" />
        <p className="text-sm">Loading settings...</p>
      </div>
    );
  }

  if (status !== "authenticated") {
    return (
      <div className="max-w-lg mx-auto my-12 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-8 text-center">
        <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto mb-4">
          <Settings className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Sign in to manage Settings
        </h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          View your FraudRadar User ID, configure default analysis language (English or Roman Urdu), and manage history.
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <Link
            href="/login?callbackUrl=/settings"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
          >
            <LogIn className="w-4 h-4" />
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const displayName = profile?.name || session?.user?.name || "—";
  const displayEmail = profile?.email || session?.user?.email || "—";
  const displayUserId = profile?.userId || session?.user?.userId || "—";
  const displayRole = profile?.role || session?.user?.role || "user";
  const isAdmin = displayRole === "admin";

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Account &amp; Preferences
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Manage your FraudRadar profile, theme, scanner defaults, and data.
        </p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 px-4 py-3 text-sm text-red-700 dark:text-red-300"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Profile Info Card */}
      <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 flex items-center justify-center font-extrabold text-lg">
              {displayName.charAt(0).toUpperCase()}
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                {displayName}
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                    isAdmin
                      ? "bg-violet-100 dark:bg-violet-500/20 text-violet-700 dark:text-violet-300"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {isAdmin ? (
                    <Crown className="w-3 h-3" />
                  ) : (
                    <User className="w-3 h-3" />
                  )}
                  {displayRole}
                </span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Member since {formatShortDate(profile?.createdAt)}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Email Address
            </p>
            <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
              {displayEmail}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              FraudRadar User ID
            </p>
            <div className="mt-1 flex items-center gap-2">
              <code className="rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-sm font-mono font-bold text-indigo-700 dark:text-indigo-300">
                {displayUserId}
              </code>
              <button
                type="button"
                onClick={handleCopyUserId}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {copiedId ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy ID
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Theme Preference Card */}
      <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-6 space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Theme Preference
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Choose how FraudRadar looks across your dashboard.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setTheme("light")}
            className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-all cursor-pointer ${
              theme === "light"
                ? "border-indigo-500 bg-indigo-50/60 dark:bg-indigo-500/10 ring-2 ring-indigo-500/20"
                : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50"
            }`}
          >
            <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
              <Sun className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Light Mode
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Crisp &amp; bright
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTheme("dark")}
            className={`flex items-center gap-3 rounded-xl border p-4 text-left transition-all cursor-pointer ${
              theme === "dark"
                ? "border-indigo-500 bg-indigo-50/60 dark:bg-indigo-500/10 ring-2 ring-indigo-500/20"
                : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50"
            }`}
          >
            <div className="w-9 h-9 rounded-lg bg-slate-800 text-indigo-300 flex items-center justify-center shrink-0">
              <Moon className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Dark Mode
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Easy on the eyes
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* Scanner Preferences Form */}
      <form
        onSubmit={handleSavePreferences}
        className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs p-6 space-y-5"
      >
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Scanner Preferences
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Configure how messages are analyzed and stored in your history.
          </p>
        </div>

        {/* Auto-Save Toggle */}
        <div className="flex items-center justify-between gap-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 p-4">
          <div className="flex items-start gap-3">
            <Database className="w-5 h-5 text-indigo-600 dark:text-indigo-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Auto-save checks to history
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                When turned off, scans still run normally but won&apos;t be stored in MongoDB.
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoSave}
            onClick={() => setAutoSave((prev) => !prev)}
            className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors cursor-pointer ${
              autoSave ? "bg-indigo-600" : "bg-slate-300 dark:bg-slate-700"
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                autoSave ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        {/* Default Language Selector */}
        <div className="space-y-2">
          <label className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Globe className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            Default Analysis Language
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setLanguage("en")}
              className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                language === "en"
                  ? "border-indigo-500 bg-indigo-50/60 dark:bg-indigo-500/10 ring-2 ring-indigo-500/20"
                  : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50"
              }`}
            >
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                English
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Standard English risk reasons &amp; safety advice
              </p>
            </button>

            <button
              type="button"
              onClick={() => setLanguage("roman-urdu")}
              className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                language === "roman-urdu"
                  ? "border-indigo-500 bg-indigo-50/60 dark:bg-indigo-500/10 ring-2 ring-indigo-500/20"
                  : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50"
              }`}
            >
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Roman Urdu
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Asaan Roman Urdu mein scam warning signs aur mashwara
              </p>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div>
            {saveMessage && (
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                {saveMessage}
              </span>
            )}
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            Save Preferences
          </button>
        </div>
      </form>

      {/* Danger Zone: Clear My History */}
      <section className="bg-white dark:bg-slate-900 rounded-2xl border border-red-200/80 dark:border-red-900/50 shadow-xs p-6 space-y-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400 mt-0.5 shrink-0" />
          <div>
            <h3 className="text-base font-bold text-red-900 dark:text-red-300">
              Clear My History
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Permanently delete all saved scam checks associated with your account. This cannot be undone.
            </p>
          </div>
        </div>

        {clearMessage && (
          <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            {clearMessage}
          </p>
        )}

        {confirmClear ? (
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleClearHistory}
              disabled={clearing}
              className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {clearing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4" />
              )}
              Yes, Delete All My Checks
            </button>
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              disabled={clearing}
              className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/30 px-4 py-2 text-sm font-semibold text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/60 transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            Clear My History
          </button>
        )}
      </section>
    </div>
  );
}
