import { useMemo } from "react";
import { usePortalLanguage, type PortalLang } from "./portalLanguage";

type S = {
  title: string;
  subtitle: string;
  f1h: string;
  f1p: string;
  f2h: string;
  f2p: string;
  f3h: string;
  f3p: string;
  cta: string;
  howTitle: string;
  s1h: string;
  s1p: string;
  s2h: string;
  s2p: string;
  s3h: string;
  s3p: string;
  diffTitle: string;
  d1h: string;
  d1p: string;
  d2h: string;
  d2p: string;
  d3h: string;
  d3p: string;
};

const STRINGS: Record<PortalLang, S> = {
  en: {
    title: "Smart Construction Planner",
    subtitle:
      "Build resilient homes with disaster-proof designs. Get accurate material estimates, construction guidance, and location-specific resilience recommendations.",
    f1h: "Material Estimation",
    f1p:
      "Calculate exact quantities of bricks, cement, sand, steel, and other materials needed for your project.",
    f2h: "Disaster Resilience",
    f2p:
      "Get engineering recommendations for earthquake, flood, fire, and storm protection tailored to your location.",
    f3h: "Step-by-Step Guide",
    f3p:
      "Follow detailed construction steps from site clearing to finishing, with labor and time estimates.",
    cta: "Start Planning Your Construction",
    howTitle: "How It Works",
    s1h: "1. Enter Details",
    s1p: "Provide location, construction type, room size, soil type, and potential hazards.",
    s2h: "2. Get Calculations",
    s2p: "Receive instant material estimates, cost projections, and labor requirements.",
    s3h: "3. Build Smart",
    s3p: "Follow resilience tips and construction steps for a safe, durable home.",
    diffTitle: "What Makes Us Different",
    d1h: "Location-Aware Guidance",
    d1p: "Recommendations based on your specific area and conditions",
    d2h: "Disaster-Specific Engineering",
    d2p: "Tailored advice for earthquakes, floods, and other hazards",
    d3h: "Practical Workflow",
    d3p: "Real construction steps you can follow with your team",
  },
  ur: {
    title: "ذہین تعمیر کا منصوبہ ساز",
    subtitle:
      "آفات سے محفوظ ڈیزائن کے ساتھ لچکدار گھر بنائیں۔ درست مواد کا تخمینہ، تعمیراتی رہنمائی، اور مقام کے مطابق لچک کی سفارشیں۔",
    f1h: "مواد کا تخمینہ",
    f1p:
      "اپنے منصوبے کے لیے اینٹ، سیمنٹ، ریت، اسٹیل وغیرہ کی درست مقدار معلوم کریں۔",
    f2h: "آفات کے خلاف لچک",
    f2p:
      "زلزلہ، سیلاب، آگ اور طوفان کے تحفظ کے لیے انجینئرنگ کی سفارشیں — آپ کے مقام کے مطابق۔",
    f3h: "مرحلہ وار رہنمائی",
    f3p:
      "سائٹ سے لے کر فائنشنگ تک تفصیلی مراحل، مزدوری اور وقت کی تخمینہ بندی۔",
    cta: "تعمیر کا منصوبہ شروع کریں",
    howTitle: "یہ کیسے کام کرتا ہے",
    s1h: "۱۔ تفصیلات درج کریں",
    s1p: "مقام، تعمیر کی قسم، کمرے کا رقبہ، مٹی کی قسم، اور ممکنہ خطرات۔",
    s2h: "۲۔ حسابات حاصل کریں",
    s2p: "فوری مواد کے تخمینے، لاگت کا تخمینہ، اور مزدوری کی ضرورت۔",
    s3h: "۳۔ ذہین تعمیر",
    s3p: "محفوظ اور پائیدار گھر کے لیے لچک کے نکات اور تعمیر کے مراحل۔",
    diffTitle: "ہمیں کیا خاص بناتا ہے",
    d1h: "مقام کے مطابق رہنمائی",
    d1p: "آپ کے علاقے اور حالات کے مطابق سفارشیں",
    d2h: "آفات کے لیے انجینئرنگ",
    d2p: "زلزلہ، سیلاب و دیگر خطرات کے لیے مخصوص مشورہ",
    d3h: "عملی ورک فلو",
    d3p: "واقعی تعمیراتی مراحل جو آپ اپنی ٹیم کے ساتھ مکمل کر سکیں",
  },
};

export function useSmartConstructionStrings(): S {
  const lang = usePortalLanguage();
  return useMemo(() => STRINGS[lang], [lang]);
}
