import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { notes, projects, siteMeta } from "./siteData";
import translations from "./enTranslations.json";

const LanguageContext = createContext(null);
const isChinese = (value) => /[\u3400-\u9fff]/.test(value);

function translateHtml(html) {
  return html.replace(/>([^<>]+)</g, (match, text) => {
    const leading = text.match(/^\s*/)[0];
    const trailing = text.match(/\s*$/)[0];
    const core = text.trim();
    return `>${leading}${translations[core] || core}${trailing}<`;
  }).replace(/(alt|title|aria-label)="([^"]+)"/g, (match, attribute, value) => `${attribute}="${translations[value] || value}"`);
}

function translateData(value) {
  if (typeof value === "string") {
    if (!isChinese(value)) return value;
    if (value.includes("<") && value.includes(">")) return translateHtml(value);
    return translations[value] || value;
  }
  if (Array.isArray(value)) return value.map(translateData);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, translateData(item)]));
  return value;
}

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(() => {
    try { return localStorage.getItem("site-language") === "en" ? "en" : "zh"; }
    catch { return "zh"; }
  });
  useEffect(() => {
    document.documentElement.lang = language === "en" ? "en" : "zh-CN";
    document.title = language === "en" ? "Jiayi Lu | AI Portfolio" : "陆佳艺 | AI 作品集";
    try { localStorage.setItem("site-language", language); } catch { /* Storage may be unavailable. */ }
  }, [language]);
  const content = useMemo(() => language === "en"
    ? { siteMeta: translateData(siteMeta), projects: translateData(projects), notes: translateData(notes) }
    : { siteMeta, projects, notes }, [language]);
  return <LanguageContext.Provider value={{ language, setLanguage, ...content }}>{children}</LanguageContext.Provider>;
}

export function useLanguage() { return useContext(LanguageContext); }
