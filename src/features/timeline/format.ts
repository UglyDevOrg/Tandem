import type { MessageKey } from "../../shared/i18n/messages";
import type { Locale } from "../../shared/preferences/types";

export const KIND_KEYS: Record<string, MessageKey> = {
  idea: "kind.idea",
  chat: "kind.chat",
  doc: "kind.doc",
  link: "kind.link",
  note: "kind.note",
  voice: "kind.voice",
  photo: "kind.photo",
  vault: "kind.vault",
};

export function relativeDay(iso: string, locale: Locale, t: (key: MessageKey) => string) {
  const date = new Date(iso);
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startThat = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round((startToday.getTime() - startThat.getTime()) / 86400000);
  if (diffDays <= 0) return t("day.today");
  if (diffDays === 1) return t("day.yesterday");
  if (locale === "en") {
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 14) return "1 week ago";
    return `${Math.round(diffDays / 7)} weeks ago`;
  }
  if (diffDays < 7) return `${diffDays} дня назад`;
  if (diffDays < 14) return "1 неделя назад";
  return `${Math.round(diffDays / 7)} недели назад`;
}

export function timeOfDay(iso: string, locale: Locale) {
  return new Date(iso).toLocaleTimeString(locale === "en" ? "en-US" : "ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  });
}
