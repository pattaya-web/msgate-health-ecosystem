import { mkdir, readFile, rename, writeFile } from "fs/promises";
import path from "path";
import { STORAGE_ROOT } from "@/lib/storage-root";
import { readJournal } from "@/lib/team-journal/store";
import { dayIn, TEAM_TZ, type JournalState } from "@/lib/team-journal/types";

/**
 * Le bot Telegram du groupe de l'équipe. Il ne lit pas la conversation (mode
 * « privacy » de Telegram laissé actif) : il poste seulement deux rappels par
 * jour, à l'heure de Dubaï comme le journal.
 *  - le matin : la to-do de chacun, ce qu'il reste à faire ;
 *  - le soir : qui n'a pas encore rempli son journal du jour, et les tâches encore ouvertes.
 *
 * Le jeton vient de TEAM_TELEGRAM_BOT_TOKEN (Coolify). L'identifiant du groupe
 * est trouvé tout seul dès que le bot y est ajouté (ou qu'on y écrit /start),
 * puis gardé sur le disque ; TEAM_TELEGRAM_CHAT_ID le force si besoin.
 */

const FILE = path.join(STORAGE_ROOT, "data", "team-telegram.json");
const API = (process.env.TEAM_TELEGRAM_API?.trim() || "https://api.telegram.org").replace(/\/+$/, "");
const MAX_LENGTH = 3800;

export type TeamLang = "fr" | "en";
export type Slot = "morning" | "evening";

export type TeamTelegramState = {
  chatId: string | null;
  chatTitle: string | null;
  lang: TeamLang;
  morningHour: number;
  eveningHour: number;
  /** « AAAA-MM-JJ:morning » → quand le rappel est parti : jamais deux fois le même. */
  sent: Record<string, string>;
  lastError: string | null;
};

const DEFAULTS: TeamTelegramState = { chatId: null, chatTitle: null, lang: "fr", morningHour: 9, eveningHour: 19, sent: {}, lastError: null };

type Holder = { data: TeamTelegramState | null; queue: Promise<unknown>; timer?: ReturnType<typeof setInterval>; running?: boolean };
const holder = ((globalThis as typeof globalThis & { __msgateTeamTelegram?: Holder }).__msgateTeamTelegram ??= { data: null, queue: Promise.resolve() });

function token() {
  return process.env.TEAM_TELEGRAM_BOT_TOKEN?.trim() || "";
}

export function isTeamBotConfigured() {
  return Boolean(token());
}

function hour(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 23 ? value : fallback;
}

export async function readTeamTelegram(): Promise<TeamTelegramState> {
  if (holder.data) return holder.data;
  let raw: Partial<TeamTelegramState> = {};
  try {
    raw = JSON.parse(await readFile(FILE, "utf8")) as Partial<TeamTelegramState>;
  } catch {
    raw = {};
  }
  holder.data = {
    chatId: typeof raw.chatId === "string" && raw.chatId ? raw.chatId : null,
    chatTitle: typeof raw.chatTitle === "string" ? raw.chatTitle : null,
    lang: raw.lang === "en" ? "en" : "fr",
    morningHour: hour(raw.morningHour, DEFAULTS.morningHour),
    eveningHour: hour(raw.eveningHour, DEFAULTS.eveningHour),
    sent: raw.sent && typeof raw.sent === "object" ? raw.sent : {},
    lastError: typeof raw.lastError === "string" ? raw.lastError : null,
  };
  return holder.data;
}

export function changeTeamTelegram(change: (state: TeamTelegramState) => void): Promise<TeamTelegramState> {
  const run = holder.queue.then(async () => {
    const next = structuredClone(await readTeamTelegram());
    change(next);
    // On ne garde que les 60 derniers envois.
    const keys = Object.keys(next.sent).sort();
    for (const key of keys.slice(0, Math.max(0, keys.length - 60))) delete next.sent[key];
    await mkdir(path.dirname(FILE), { recursive: true });
    const tmp = `${FILE}.${process.pid}.tmp`;
    await writeFile(tmp, JSON.stringify(next, null, 1));
    await rename(tmp, FILE);
    holder.data = next;
    return next;
  });
  holder.queue = run.catch(() => undefined);
  return run;
}

type TgResponse<T> = { ok?: boolean; result?: T; description?: string; parameters?: { migrate_to_chat_id?: number } };

async function tg<T>(method: string, body: Record<string, unknown> = {}): Promise<TgResponse<T>> {
  const key = token();
  if (!key) throw new Error("Bot pas branché : TEAM_TELEGRAM_BOT_TOKEN manque sur le serveur");
  const res = await fetch(`${API}/bot${key}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const raw = await res.text();
  try {
    return JSON.parse(raw) as TgResponse<T>;
  } catch {
    throw new Error(`Réponse Telegram inattendue (HTTP ${res.status})`);
  }
}

/** Le nom du bot (@…), pour vérifier que le jeton est bon. */
export async function botName() {
  const res = await tg<{ username?: string }>("getMe");
  if (!res.ok) throw new Error(res.description || "Jeton refusé par Telegram");
  return res.result?.username ? `@${res.result.username}` : null;
}

type Chat = { id: number; type: string; title?: string };
type Update = { update_id: number; message?: { chat: Chat }; my_chat_member?: { chat: Chat; new_chat_member?: { status?: string } } };

/** Cherche le groupe où le bot a été ajouté (ou où quelqu'un a écrit /start) et le garde. */
export async function discoverGroup(): Promise<{ chatId: string; title: string } | null> {
  const forced = process.env.TEAM_TELEGRAM_CHAT_ID?.trim();
  if (forced) {
    await changeTeamTelegram((state) => {
      state.chatId = forced;
    });
    return { chatId: forced, title: (await readTeamTelegram()).chatTitle ?? forced };
  }
  const res = await tg<Update[]>("getUpdates", { allowed_updates: ["message", "my_chat_member"], timeout: 0 });
  if (!res.ok) throw new Error(res.description || "Lecture Telegram impossible");
  let found: Chat | null = null;
  for (const update of res.result ?? []) {
    const chat = update.my_chat_member?.chat ?? update.message?.chat;
    if (!chat || (chat.type !== "group" && chat.type !== "supergroup")) continue;
    // Bot retiré du groupe : ce groupe-là ne compte plus.
    const status = update.my_chat_member?.new_chat_member?.status;
    if (status === "left" || status === "kicked") {
      if (found?.id === chat.id) found = null;
      continue;
    }
    found = chat;
  }
  if (!found) return null;
  const chatId = String(found.id);
  const title = found.title ?? chatId;
  await changeTeamTelegram((state) => {
    state.chatId = chatId;
    state.chatTitle = title;
    state.lastError = null;
  });
  return { chatId, title };
}

/** Le mode HTML de Telegram casse sur un `&`, un `<` ou un `>` non échappé. */
function esc(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export async function sendToGroup(html: string) {
  const state = await readTeamTelegram();
  const chatId = state.chatId ?? (await discoverGroup())?.chatId;
  if (!chatId) throw new Error("Groupe introuvable : ajoute le bot au groupe puis écris /start dedans");
  const text = html.length > MAX_LENGTH ? `${html.slice(0, MAX_LENGTH)}\n…` : html;
  let res = await tg("sendMessage", { chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true });
  // Un groupe devenu « supergroupe » change d'identifiant : Telegram donne le nouveau.
  const moved = res.parameters?.migrate_to_chat_id;
  if (!res.ok && moved) {
    await changeTeamTelegram((next) => {
      next.chatId = String(moved);
    });
    res = await tg("sendMessage", { chat_id: String(moved), text, parse_mode: "HTML", disable_web_page_preview: true });
  }
  if (!res.ok) throw new Error(res.description || "Envoi Telegram refusé");
}

const T = {
  fr: {
    morning: "☀️ <b>To-do du jour</b>",
    evening: "🌙 <b>Point du soir</b>",
    left: (n: number) => (n === 1 ? "1 tâche à faire" : `${n} tâches à faire`),
    nothing: "rien en attente ✅",
    missing: "📝 <b>Journal pas encore rempli</b>",
    allWritten: "📝 Tout le monde a rempli son journal du jour ✅",
    doneToday: (n: number) => `${n} faite${n > 1 ? "s" : ""} aujourd'hui`,
    remaining: "<b>Encore à faire</b>",
    open: "Ouvrir le journal",
    more: (n: number) => `… et ${n} autre${n > 1 ? "s" : ""}`,
  },
  en: {
    morning: "☀️ <b>Today's to-do</b>",
    evening: "🌙 <b>Evening check</b>",
    left: (n: number) => (n === 1 ? "1 task left" : `${n} tasks left`),
    nothing: "nothing pending ✅",
    missing: "📝 <b>Journal not filled in yet</b>",
    allWritten: "📝 Everyone has filled in today's journal ✅",
    doneToday: (n: number) => `${n} done today`,
    remaining: "<b>Still to do</b>",
    open: "Open the journal",
    more: (n: number) => `… and ${n} more`,
  },
};

function dayTitle(day: string, lang: TeamLang) {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString(lang === "en" ? "en-US" : "fr-FR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
}

function journalUrl() {
  const base = process.env.PUBLIC_BASE_URL?.trim().replace(/\/+$/, "") || "https://www.mabillmafia.com";
  return `${base}/journal`;
}

const MAX_ITEMS = 8;

function todoBlock(journal: JournalState, memberId: string, lang: TeamLang) {
  const t = T[lang];
  const open = journal.todos.filter((todo) => todo.memberId === memberId && !todo.done).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const lines = open.slice(0, MAX_ITEMS).map((todo) => `• ${esc(todo.text)}`);
  if (open.length > MAX_ITEMS) lines.push(t.more(open.length - MAX_ITEMS));
  return { count: open.length, lines };
}

export function buildMessage(journal: JournalState, slot: Slot, day: string, lang: TeamLang) {
  const t = T[lang];
  const parts: string[] = [`${slot === "morning" ? t.morning : t.evening} · ${esc(dayTitle(day, lang))}`];

  if (slot === "evening") {
    const missing = journal.members.filter((member) => !(journal.days[day]?.notes[member.id] ?? "").trim());
    parts.push(missing.length ? `${t.missing} : ${missing.map((member) => esc(member.name)).join(", ")}` : t.allWritten);
    parts.push(t.remaining);
  }

  for (const member of journal.members) {
    const { count, lines } = todoBlock(journal, member.id, lang);
    const doneToday = journal.todos.filter((todo) => todo.memberId === member.id && todo.done && todo.doneDay === day).length;
    const head = `<b>${esc(member.name)}</b> — ${count ? t.left(count) : t.nothing}${slot === "evening" && doneToday ? ` · ${t.doneToday(doneToday)}` : ""}`;
    parts.push([head, ...lines].join("\n"));
  }

  parts.push(`👉 <a href="${journalUrl()}">${t.open}</a>`);
  return parts.join("\n\n");
}

/** Envoie un rappel tout de suite (bouton de test de l'admin, ou l'horloge). */
export async function sendReminder(slot: Slot, now = new Date()) {
  const [journal, state] = await Promise.all([readJournal(), readTeamTelegram()]);
  const day = dayIn(now);
  await sendToGroup(buildMessage(journal, slot, day, state.lang));
  await changeTeamTelegram((next) => {
    next.sent[`${day}:${slot}`] = now.toISOString();
    next.lastError = null;
  });
}

function hourInTeamTz(now: Date) {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: TEAM_TZ, hour: "2-digit", hour12: false }).format(now)) % 24;
}

/** Appelée chaque minute : envoie le rappel du créneau s'il est l'heure et qu'il n'est pas déjà parti. */
export async function runTeamReminders(now = new Date()) {
  if (!isTeamBotConfigured() || holder.running) return;
  holder.running = true;
  try {
    let state = await readTeamTelegram();
    // Pas encore de groupe : on le cherche toutes les 5 min (Telegram n'en garde la trace que 24 h).
    if (!state.chatId && now.getUTCMinutes() % 5 === 0) {
      const found = await discoverGroup().catch(() => null);
      if (found) {
        state = await readTeamTelegram();
        await sendToGroup(state.lang === "en" ? "👋 Team bot connected: everyone's to-do every morning, and an evening check on the journal." : "👋 Bot de l'équipe branché : la to-do de chacun chaque matin, et un point du soir sur le journal.").catch(() => undefined);
      }
    }
    const day = dayIn(now);
    const h = hourInTeamTz(now);
    // Fenêtre de 3 h : un serveur redémarré à 9 h 40 envoie quand même celui de 9 h, mais pas à minuit.
    const due = (["morning", "evening"] as Slot[]).find((slot) => {
      const at = slot === "morning" ? state.morningHour : state.eveningHour;
      return h >= at && h < at + 3 && !state.sent[`${day}:${slot}`];
    });
    if (!due) return;
    try {
      await sendReminder(due, now);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await changeTeamTelegram((next) => {
        next.lastError = message;
        // Pas de groupe trouvé : on réessaiera à la prochaine minute, sans marquer le créneau.
      });
    }
  } finally {
    holder.running = false;
  }
}

export function startTeamReminders() {
  if (holder.timer) return;
  if (process.env.NODE_ENV !== "production" && process.env.TEAM_TELEGRAM_TICK !== "1") return;
  if (process.env.TEAM_TELEGRAM_TICK === "0") return;
  holder.timer = setInterval(() => void runTeamReminders(), 60_000);
  setTimeout(() => void runTeamReminders(), 25_000);
}
