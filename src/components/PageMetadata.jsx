import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useLanguage } from "../context/useLanguage";
import { metadata } from "../utils/metadata";

export default function PageMetadata() {
  const { pathname, search } = useLocation();
  const { language } = useLanguage();
  useEffect(() => {
    const { title, description, robots } = metadata(pathname, language);
    document.title = title;
    document.querySelector('meta[name="description"]').content = description;
    document.querySelector('meta[name="robots"]').content =
      search ? "noindex,follow" : robots;
  }, [pathname, language, search]);
  return null;
}
