export type Lang = "en" | "hi";

export const dict = {
  en: {
    brand: "Care Saathi",
    tagline: "Your Trusted Personal Care Companion",
    promise: "Dignified personal care, trusted caregivers and peace of mind for families.",
    nonClinicalBadge: "Non-Clinical Personal Hygiene Assistance • Not a Medical Service",
    nav: {
      home: "Home",
      services: "Care Services",
      book: "Book Care",
      tips: "Care Tips",
      about: "About Us",
      family: "Family Dashboard",
      caregiver: "Caregiver",
      admin: "Admin",
      login: "Sign In",
      logout: "Sign Out",
    },
    heroTitle: "Dignified Personal Hygiene Care at Home",
    heroSubtitle:
      "Trained and appropriately screened caregivers helping elderly individuals and families with respectful daily personal hygiene assistance in the comfort of home.",
    ctaBook: "Book Personal Care",
    ctaAssistant: "Talk to Care Saathi AI",
    ctaJoinCaregiver: "Become a Caregiver",
    sosButton: "Emergency Support",
    highContrast: "High Contrast",
    largeText: "Large Text",
    hindiSwitch: "हिंदी",
  },
  hi: {
    brand: "केयर साथी",
    tagline: "आपका विश्वनीय व्यक्तिगत देखभाल साथी",
    promise: "सम्मानजनक व्यक्तिगत देखभाल, सत्यापित देखभालकर्ता और परिवारों के लिए मन की शांति।",
    nonClinicalBadge: "गैर-चिकित्सीय व्यक्तिगत स्वच्छता सहायता • यह चिकित्सा सेवा नहीं है",
    nav: {
      home: "होम",
      services: "सेवाएं",
      book: "बुकिंग करें",
      tips: "देखभाल टिप्स",
      about: "हमारे बारे में",
      family: "परिवार डैशबोर्ड",
      caregiver: "केयरगिवर",
      admin: "एडमिन",
      login: "लॉग इन",
      logout: "लॉग आउट",
    },
    heroTitle: "घर पर सम्मानजनक व्यक्तिगत स्वच्छता देखभाल",
    heroSubtitle:
      "प्रशिक्षित और उचित रूप से जांचे गए देखभालकर्ता बुजुर्गों और परिवारों को घर के आराम में सम्मानजनक दैनिक व्यक्तिगत स्वच्छता सहायता प्रदान करते हैं।",
    ctaBook: "देखभाल बुक करें",
    ctaAssistant: "केयर साथी AI से बात करें",
    ctaJoinCaregiver: "केयरगिवर बनें",
    sosButton: "आपातकालीन सहायता",
    highContrast: "उच्च कंट्रास्ट",
    largeText: "बड़े अक्षर",
    hindiSwitch: "English",
  },
} as const;

export function t(lang: Lang) {
  return dict[lang] ?? dict.en;
}
