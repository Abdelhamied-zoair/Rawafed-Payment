import { useCallback, useEffect, useState } from "react";

const KEY = "darkMode";

/** Light/dark preference for this device. */
export function useTheme() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    let stored = false;
    try {
      stored = localStorage.getItem(KEY) === "true";
    } catch {
      stored = false;
    }
    setDark(stored);
    document.documentElement.classList.toggle("dark", stored);
  }, []);

  const set = useCallback((next: boolean) => {
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem(KEY, String(next));
    } catch {
      /* storage blocked: the choice lasts for this visit */
    }
  }, []);

  return { dark, setDark: set };
}
