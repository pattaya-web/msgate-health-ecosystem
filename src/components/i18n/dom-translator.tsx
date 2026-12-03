"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useAuth } from "@/lib/auth/auth-context";
import { startDomTranslation, Translator, type Dictionary } from "@/lib/i18n/translate";

/**
 * La langue de l'interface : celle choisie à la main dans le menu (gardée
 * dans ce navigateur), sinon celle du compte (AUTH_USERS « lang »), sinon le
 * français. La dernière langue vue sert aussi à la page de connexion.
 */
const CHOICE_KEY = "msgate-lang";
const LAST_KEY = "msgate-lang-last";
const EVENT = "msgate-lang";

export type UiLang = "fr" | "en";

function read(key: string): UiLang | null {
  try {
    const value = localStorage.getItem(key);
    return value === "en" || value === "fr" ? value : null;
  } catch {
    return null;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

const choiceSnapshot = () => read(CHOICE_KEY);
const lastSnapshot = () => read(LAST_KEY);
const serverSnapshot = () => null;

export function useUiLang(): UiLang {
  const { user, loading } = useAuth();
  const choice = useSyncExternalStore(subscribe, choiceSnapshot, serverSnapshot);
  const last = useSyncExternalStore(subscribe, lastSnapshot, serverSnapshot);
  // Un compte en anglais (Alexander) reste en anglais : pas de retour au français possible.
  if (user?.lang === "en") return "en";
  if (choice) return choice;
  if (user) return "fr";
  return loading || !user ? (last ?? "fr") : "fr";
}

/** Change la langue (bouton du menu). Revenir au français recharge la page pour retrouver les textes d'origine. */
export function setUiLang(lang: UiLang) {
  try {
    localStorage.setItem(CHOICE_KEY, lang);
    localStorage.setItem(LAST_KEY, lang);
  } catch {
    // stockage indisponible : la langue du compte reste appliquée
  }
  if (lang === "fr") window.location.reload();
  else window.dispatchEvent(new Event(EVENT));
}

export function DomTranslator() {
  const lang = useUiLang();

  useEffect(() => {
    try {
      localStorage.setItem(LAST_KEY, lang);
    } catch {
      // sans importance
    }
    if (lang !== "en") return;
    document.documentElement.lang = "en";
    let alive = true;
    let stop: (() => void) | undefined;
    // Le dictionnaire n'est chargé que pour un compte en anglais.
    void import("@/lib/i18n/en.json").then((mod) => {
      if (!alive) return;
      stop = startDomTranslation(new Translator(mod.default as unknown as Dictionary));
    });
    return () => {
      alive = false;
      stop?.();
    };
  }, [lang]);

  return null;
}
