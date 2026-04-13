import { useMemo } from "react";
import { usePortalLanguage, type PortalLang } from "./portalLanguage";

export type DisasterDashboardStrings = {
  title: string;
  subtitle: string;
  footer: string;
  detail: {
    backToDashboard: string;
    disasterNotFound: string;
    returnToDashboard: string;
    pakistanHistory: string;
    seasonalPeriod: string;
    emergencyTitle: string;
    emergencyLine: string;
  };
  monthsShort: string[];
  guidanceUi: {
    viewGuidance: string;
    hideImage: string;
    viewImage: string;
    playVideo: string;
    speed: string;
    subtitles: string;
    subtitleOff: string;
    subtitleEnglish: string;
    subtitleUrdu: string;
    fullscreen: string;
    videoUnsupported: string;
    tapToPlay: string;
    unableToLoadVideo: string;
    loadingVideo: string;
    videoUnavailable: string;
    audioUnavailable: string;
    imageHiddenWhileVideo: string;
    subtitlesUnavailable: string;
    listenGuidance: string;
    beforeTitle: string;
    duringTitle: string;
    afterTitle: string;
    closeFullscreen: string;
    ariaPlayVideo: string;
    ariaFullscreen: string;
    ariaListenAudio: string;
  };
};

const STRINGS: Record<PortalLang, DisasterDashboardStrings> = {
  en: {
    title: "Disaster Dashboard",
    subtitle:
      "Comprehensive disaster information and safety guidance for Pakistan. Select a disaster type to learn about preparedness, response, and recovery measures.",
    footer: "Stay informed. Stay prepared. Stay safe.",
    detail: {
      backToDashboard: "Back to Dashboard",
      disasterNotFound: "Disaster Not Found",
      returnToDashboard: "Return to Dashboard",
      pakistanHistory: "Pakistan History",
      seasonalPeriod: "Seasonal Period",
      emergencyTitle: "Emergency Contacts",
      emergencyLine:
        "National Emergency: 15 | Rescue Services: 1122 | Police: 15",
    },
    monthsShort: [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ],
    guidanceUi: {
      viewGuidance: "View Guidance",
      hideImage: "Hide Image",
      viewImage: "View Image",
      playVideo: "▶ Play Video",
      speed: "Speed",
      subtitles: "Subtitles",
      subtitleOff: "Off",
      subtitleEnglish: "English",
      subtitleUrdu: "Urdu",
      fullscreen: "Fullscreen",
      videoUnsupported: "Your browser does not support HTML5 video.",
      tapToPlay: "Tap play to start the video on your device.",
      unableToLoadVideo:
        "Unable to load this guidance video. Check console for source and codec diagnostics.",
      loadingVideo: "Loading video...",
      videoUnavailable: "Guidance video is not available for this disaster yet.",
      audioUnavailable: "Guidance audio is not available for this disaster yet.",
      imageHiddenWhileVideo: "Image is hidden while video is playing.",
      subtitlesUnavailable: "Subtitles are currently unavailable for this video.",
      listenGuidance: "🎧 Listen Guidance",
      beforeTitle: "Before Disaster (Preparedness)",
      duringTitle: "During Disaster",
      afterTitle: "After Disaster",
      closeFullscreen: "Close fullscreen image",
      ariaPlayVideo: "Play guidance video",
      ariaFullscreen: "Open video in fullscreen",
      ariaListenAudio: "Listen guidance audio",
    },
  },
  ur: {
    title: "آفات کا ڈیش بورڈ",
    subtitle:
      "پاکستان کے لیے جامع آفات کی معلومات اور حفاظتی رہنمائی۔ تیاری، ردعمل، اور بحالی کے اقدامات جاننے کے لیے آفات کی قسم منتخب کریں۔",
    footer: "باخبر رہیں۔ تیار رہیں۔ محفوظ رہیں۔",
    detail: {
      backToDashboard: "ڈیش بورڈ پر واپس",
      disasterNotFound: "آفت نہیں ملی",
      returnToDashboard: "ڈیش بورڈ پر واپس جائیں",
      pakistanHistory: "پاکستان میں تاریخ",
      seasonalPeriod: "موسمی دور",
      emergencyTitle: "ہنگامی رابطے",
      emergencyLine:
        "قومی ہنگامی نمبر: 15 | بچاؤ خدمات: 1122 | پولیس: 15",
    },
    monthsShort: [
      "جنوری",
      "فروری",
      "مارچ",
      "اپریل",
      "مئی",
      "جون",
      "جولائی",
      "اگست",
      "ستمبر",
      "اکتوبر",
      "نومبر",
      "دسمبر",
    ],
    guidanceUi: {
      viewGuidance: "رہنمائی دیکھیں",
      hideImage: "تصویر چھپائیں",
      viewImage: "تصویر دیکھیں",
      playVideo: "▶ ویڈیو چلائیں",
      speed: "رفتار",
      subtitles: "ذیلی عنوانات",
      subtitleOff: "بند",
      subtitleEnglish: "انگریزی",
      subtitleUrdu: "اردو",
      fullscreen: "پوری سکرین",
      videoUnsupported: "آپ کا براؤزر HTML5 ویڈیو کی حمایت نہیں کرتا۔",
      tapToPlay: "آلہ پر ویڈیو شروع کرنے کے لیے چلائیں پر تھپتھائیں۔",
      unableToLoadVideo:
        "یہ رہنمائی ویڈیو لوڈ نہیں ہو سکی۔ ذریعہ اور کوڈیک کے لیے کنسول دیکھیں۔",
      loadingVideo: "ویڈیو لوڈ ہو رہی ہے...",
      videoUnavailable: "اس آفت کے لیے ابھی رہنمائی ویڈیو دستیاب نہیں۔",
      audioUnavailable: "اس آفت کے لیے ابھی آڈیو رہنمائی دستیاب نہیں۔",
      imageHiddenWhileVideo: "ویڈیو چلتے وقت تصویر چھپی ہوئی ہے۔",
      subtitlesUnavailable: "اس ویڈیو کے لیے ذیلی عنوانات فی الوقت دستیاب نہیں۔",
      listenGuidance: "🎧 آڈیو رہنمائی سنیں",
      beforeTitle: "آفت سے پہلے (تیاری)",
      duringTitle: "آفت کے دوران",
      afterTitle: "آفت کے بعد",
      closeFullscreen: "پوری سکرین تصویر بند کریں",
      ariaPlayVideo: "رہنمائی ویڈیو چلائیں",
      ariaFullscreen: "ویڈیو پوری سکرین میں کھولیں",
      ariaListenAudio: "رہنمائی آڈیو سنیں",
    },
  },
};

export function useDisasterDashboardStrings(): DisasterDashboardStrings {
  const lang = usePortalLanguage();
  return useMemo(() => STRINGS[lang], [lang]);
}
