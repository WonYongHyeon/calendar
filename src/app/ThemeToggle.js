"use client";

import { useEffect } from "react";

const THEME_KEY = "haevelyn-theme";

export default function ThemeToggle() {
  useEffect(() => {
    if (document.documentElement.dataset.theme) return;

    const savedTheme = window.localStorage.getItem(THEME_KEY);
    const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
    document.documentElement.dataset.theme = savedTheme || (prefersDark ? "dark" : "light");
  }, []);

  function toggleTheme() {
    const nextTheme =
      document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = nextTheme;
    window.localStorage.setItem(THEME_KEY, nextTheme);
  }

  return (
    <button
      className="themeToggle"
      type="button"
      onClick={toggleTheme}
      aria-label="화면 테마 전환"
      title="화면 테마 전환"
    >
      <span className="themeToggleLightIcon" aria-hidden="true">☾</span>
      <span className="themeToggleDarkIcon" aria-hidden="true">☀</span>
    </button>
  );
}
