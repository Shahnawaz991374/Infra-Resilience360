import { useMemo } from "react";
import { usePortalLanguage, type PortalLang } from "./portalLanguage";

type S = {
  title: string;
  subtitle: string;
  footer: string;
};

const STRINGS: Record<PortalLang, S> = {
  en: {
    title: "Disaster Dashboard",
    subtitle:
      "Comprehensive disaster information and safety guidance for Pakistan. Select a disaster type to learn about preparedness, response, and recovery measures.",
    footer: "Stay informed. Stay prepared. Stay safe.",
  },
  ur: {
    title: "آفات کا ڈیش بورڈ",
    subtitle:
      "پاکستان کے لیے جامع آفات کی معلومات اور حفاظتی رہنمائی۔ تیاری، ردعمل، اور بحالی کے اقدامات جاننے کے لیے آفات کی قسم منتخب کریں۔",
    footer: "باخبر رہیں۔ تیار رہیں۔ محفوظ رہیں۔",
  },
};

export function useDisasterDashboardStrings(): S {
  const lang = usePortalLanguage();
  return useMemo(() => STRINGS[lang], [lang]);
}
