import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type PortalLang = "en" | "ur";

const STORAGE_KEY = "r360-portal-lang";

export function readPortalLangFromLocation(): PortalLang {
  if (typeof window === "undefined") return "en";
  try {
    const p = new URLSearchParams(window.location.search);
    const v = p.get("lang");
    if (v === "ur" || v === "en") {
      sessionStorage.setItem(STORAGE_KEY, v);
      return v;
    }
  } catch {
    /* ignore */
  }
  try {
    const s = sessionStorage.getItem(STORAGE_KEY);
    if (s === "ur" || s === "en") return s;
  } catch {
    /* ignore */
  }
  return "en";
}

const PortalLangContext = createContext<PortalLang>("en");

export function PortalLanguageProvider({ children }: { children: ReactNode }) {
  const [lang] = useState<PortalLang>(() => readPortalLangFromLocation());

  useEffect(() => {
    document.documentElement.lang = lang === "ur" ? "ur-PK" : "en-GB";
    document.documentElement.dir = lang === "ur" ? "rtl" : "ltr";
    try {
      sessionStorage.setItem(STORAGE_KEY, lang);
    } catch {
      /* ignore */
    }
  }, [lang]);

  return <PortalLangContext.Provider value={lang}>{children}</PortalLangContext.Provider>;
}

export function usePortalLanguage(): PortalLang {
  return useContext(PortalLangContext);
}
