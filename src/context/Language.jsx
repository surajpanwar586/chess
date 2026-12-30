import { useEffect, useState } from "react";
import { Language, useLanguage } from "./useLanguage";
import hindi from "./hindi.json";

const key = "chess-language";
const english = text => text;
const translate = text => Object.hasOwn(hindi, text) ? hindi[text] : text;

function preference() {
  try {
    return localStorage.getItem(key) === "hi" ? "hi" : "en";
  } catch {
    return "en";
  }
}

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(preference);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  function toggle() {
    const next = language === "en" ? "hi" : "en";
    setLanguage(next);
    try {
      localStorage.setItem(key, next);
    } catch {
      // Keep the selection for this visit when storage is unavailable.
    }
  }

  const t = language === "hi" ? translate : english;
  return <Language.Provider value={{ language, toggle, t }}>{children}</Language.Provider>;
}

export function Label({ children }) {
  return useLanguage().t(children);
}

export function LanguageButton() {
  const { language, toggle } = useLanguage();
  const englishActive = language === "en";
  return <button type="button" className="language-button" onClick={toggle}
    lang={englishActive ? "hi" : "en"}
    title={englishActive ? "Switch to Hindi" : "अंग्रेज़ी चुनें"}>
    <svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.7">
      <circle cx="12" cy="12" r="10" /><ellipse cx="12" cy="12" rx="4" ry="10" /><path d="M2 12h20" />
    </svg>
    {englishActive ? "हिन्दी" : "English"}
  </button>;
}
