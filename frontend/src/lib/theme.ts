import { useEffect, useState } from "react";

export function useTheme() {
  const [dark, setDark] = useState(() => localStorage.getItem("lamma.theme") ? localStorage.getItem("lamma.theme") === "dark" : matchMedia("(prefers-color-scheme: dark)").matches);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem("lamma.theme", dark ? "dark" : "light");
    window.dispatchEvent(new Event("lamma-theme"));
  }, [dark]);
  useEffect(() => {
    const sync = () => setDark(localStorage.getItem("lamma.theme") === "dark");
    window.addEventListener("lamma-theme", sync);
    return () => window.removeEventListener("lamma-theme", sync);
  }, []);
  return { dark, toggle: () => setDark(!dark) };
}
