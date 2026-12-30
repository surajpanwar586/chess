import { createContext, useContext } from "react";

export const Language = createContext(null);

export function useLanguage() {
  const context = useContext(Language);
  if (!context) throw new Error("useLanguage must be used inside LanguageProvider.");
  return context;
}
