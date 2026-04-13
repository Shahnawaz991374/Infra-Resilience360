import { useMemo } from "react";
import { usePortalLanguage, type PortalLang } from "./portalLanguage";

type S = {
  brand: string;
  navDashboard: string;
  navDetection: string;
  navCost: string;
  navReport: string;
  systemStatus: string;
  aiModel: string;
  online: string;
  database: string;
  connected: string;
  disconnected: string;
  costHint: string;
};

const STRINGS: Record<PortalLang, S> = {
  en: {
    brand: "Retrofit Pro",
    navDashboard: "Dashboard",
    navDetection: "Detection Result",
    navCost: "Cost Breakdown",
    navReport: "Final Report",
    systemStatus: "System Status",
    aiModel: "AI Model",
    online: "Online",
    database: "Database",
    connected: "Connected",
    disconnected: "Disconnected",
    costHint: "Click to view cost parameters →",
  },
  ur: {
    brand: "ریٹروفٹ پرو",
    navDashboard: "ڈیش بورڈ",
    navDetection: "نتیجۂ تشخیص",
    navCost: "لاگت کی تفصیل",
    navReport: "حتمی رپورٹ",
    systemStatus: "سسٹم کی حالت",
    aiModel: "مصنوعی ذہانت ماڈل",
    online: "آن لائن",
    database: "ڈیٹا بیس",
    connected: "مربوط",
    disconnected: "غیر مربوط",
    costHint: "لاگت کے پیرامیٹرز دیکھنے کے لیے کلک کریں ←",
  },
};

export function useRetrofitStrings(): S {
  const lang = usePortalLanguage();
  return useMemo(() => STRINGS[lang], [lang]);
}
