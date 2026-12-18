"use client";

import { createContext, useContext, useEffect, useSyncExternalStore } from "react";

const THEME_STORAGE_KEY = "fraudradar-theme";
const PREFS_STORAGE_KEY = "fraudradar-prefs";

const listeners = new Set();

function notifyListeners() {
  listeners.forEach((cb) => cb());
}

function subscribe(callback) {
  listeners.add(callback);
  const handleStorage = () => callback();
  if (typeof window !== "undefined") {
    window.addEventListener("storage", handleStorage);
  }
  return () => {
    listeners.delete(callback);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorage);
    }
  };
}

function getThemeSnapshot() {
  if (typeof window === "undefined") return "light";
  const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (stored === "dark" || stored === "light") return stored;
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function getThemeServerSnapshot() {
  return "light";
}

const DEFAULT_PREFS_JSON = JSON.stringify({ autoSave: true, language: "en" });

function getPrefsSnapshot() {
  if (typeof window === "undefined") return DEFAULT_PREFS_JSON;
  return window.localStorage.getItem(PREFS_STORAGE_KEY) || DEFAULT_PREFS_JSON;
}

function getPrefsServerSnapshot() {
  return DEFAULT_PREFS_JSON;
}

const ThemeContext = createContext({
  theme: "light",
  setTheme: () => {},
  toggleTheme: () => {},
  prefs: { autoSave: true, language: "en" },
  setPrefs: () => {},
});

export function ThemeProvider({ children }) {
  const theme = useSyncExternalStore(
    subscribe,
    getThemeSnapshot,
    getThemeServerSnapshot
  );

  const prefsJson = useSyncExternalStore(
    subscribe,
    getPrefsSnapshot,
    getPrefsServerSnapshot
  );

  let prefs = { autoSave: true, language: "en" };
  try {
    const parsed = JSON.parse(prefsJson);
    prefs = {
      autoSave: parsed?.autoSave !== false,
      language: parsed?.language === "roman-urdu" ? "roman-urdu" : "en",
    };
  } catch {
    prefs = { autoSave: true, language: "en" };
  }

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [theme]);

  function setTheme(nextTheme) {
    if (typeof window === "undefined") return;
    const value = nextTheme === "dark" ? "dark" : "light";
    window.localStorage.setItem(THEME_STORAGE_KEY, value);
    notifyListeners();
  }

  function toggleTheme() {
    setTheme(theme === "dark" ? "light" : "dark");
  }

  function setPrefs(nextPartial) {
    if (typeof window === "undefined") return;
    const merged = {
      autoSave:
        typeof nextPartial.autoSave === "boolean"
          ? nextPartial.autoSave
          : prefs.autoSave,
      language:
        nextPartial.language === "roman-urdu" || nextPartial.language === "en"
          ? nextPartial.language
          : prefs.language,
    };
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(merged));
    notifyListeners();
  }

  return (
    <ThemeContext.Provider
      value={{ theme, setTheme, toggleTheme, prefs, setPrefs }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
