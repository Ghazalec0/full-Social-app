import { Languages, Moon, Sun } from "lucide-react";
import { useI18n } from "../lib/i18n";
import { useTheme } from "../lib/theme";

// زراير اللغة والدارك مود: بتظهر في صفحة الدخول وفي الهيدر
export function Preferences({ className = "" }: { className?: string }) {
  const { lang, setLang, t } = useI18n();
  const { dark, toggle } = useTheme();
  return (
    <div className={`prefs ${className}`}>
      <button className="btn ghost sm" onClick={() => setLang(lang === "ar" ? "en" : "ar")} aria-label={t("Switch language")}>
        <Languages size={16} /><span className="lang-label">{lang === "ar" ? "English" : "العربية"}</span>
      </button>
      <button className="icon pref-theme" onClick={toggle} aria-label={t("Toggle dark mode")} title={dark ? t("Light mode") : t("Dark mode")}>
        {dark ? <Sun size={20} /> : <Moon size={20} />}
      </button>
    </div>
  );
}
