import { mkdir, readFile, rename, writeFile } from "fs/promises";
import path from "path";
import { STORAGE_ROOT } from "@/lib/storage-root";
import { readJournal } from "@/lib/team-journal/store";
import { dayIn, shiftDay, TEAM_TZ, type JournalMember, type JournalState } from "@/lib/team-journal/types";

/**
 * Le bot Telegram du groupe de l'équipe. Il ne lit pas la conversation (mode
 * « privacy » de Telegram laissé actif) : il poste des rappels courts.
 *  - le matin (heure de Dubaï) : la to-do de chacun ;
 *  - le soir (heure de Dubaï) : qui n'a pas rempli son journal, ce qu'il reste ;
 *  - à 23 h 59 (Dubaï) : le bilan du jour — ce que chacun a fait, puis les
 *    prochaines actions ;
 *  - à 23 h chez chacun (Dubaï pour Mady et Kelly, Allemagne pour Alexander) :
 *    un rappel à son nom, avec ce qu'il a écrit et ce qu'il lui reste.
 * Chacun est tagué : @pseudo, ou par son compte Telegram quand il n'a pas de
 * pseudo (Kelly) — il suffit qu'elle écrive /start@<bot> dans le groupe.
 *
 * Le jeton vient de TEAM_TELEGRAM_BOT_TOKEN (Coolify). Le groupe est trouvé
 * tout seul (bot ajouté, ou /start écrit dedans) puis gardé sur le disque.
 */

const FILE = path.join(STORAGE_ROOT, "data", "team-telegram.json");
const API = (process.env.TEAM_TELEGRAM_API?.trim() || "https://api.telegram.org").replace(/\/+$/, "");
const MAX_LENGTH = 3800;

export type TeamLang = "fr" | "en";
export type Slot = "morning" | "evening";

/** Réglages d'une personne pour le bot : comment la taguer, son fuseau, l'heure de son rappel du soir. */
export type TeamPerson = { tg: string; tz: string; finalHour: number; lang: TeamLang };
export type SeenUser = { id: number; name: string; username: string | null };

export type TeamTelegramState = {
  chatId: string | null;
  chatTitle: string | null;
  lang: TeamLang;
  morningHour: number;
  eveningHour: number;
  people: Record<string, TeamPerson>;
  /** Ceux qui ont écrit au bot dans le groupe : de quoi taguer quelqu'un sans pseudo. */
  seen: SeenUser[];
  offset: number;
  /** « AAAA-MM-JJ:morning », « AAAA-MM-JJ:final:kelly »… → quand c'est parti : jamais deux fois. */
  sent: Record<string, string>;
  lastError: string | null;
};

export const TIMEZONES: Array<{ id: string; fr: string; en: string }> = [
  { id: "Asia/Dubai", fr: "Dubaï", en: "Dubai" },
  { id: "Europe/Berlin", fr: "Allemagne", en: "Germany" },
  { id: "Europe/Paris", fr: "France", en: "France" },
  { id: "Europe/London", fr: "Londres", en: "London" },
  { id: "America/New_York", fr: "New York", en: "New York" },
];

const DEFAULT_PEOPLE: Record<string, TeamPerson> = {
  mady: { tg: "@mvdyprince", tz: "Asia/Dubai", finalHour: 23, lang: "fr" },
  alexander: { tg: "@reaganmusk", tz: "Europe/Berlin", finalHour: 23, lang: "en" },
  kelly: { tg: "", tz: "Asia/Dubai", finalHour: 23, lang: "fr" },
};

type Holder = { data: TeamTelegramState | null; queue: Promise<unknown>; timer?: ReturnType<typeof setInterval>; running?: boolean };
const holder = ((globalThis as typeof globalThis & { __msgateTeamTelegram?: Holder }).__msgateTeamTelegram ??= { data: null, queue: Promise.resolve() });

function token() {
  return process.env.TEAM_TELEGRAM_BOT_TOKEN?.trim() || "";
}

export function isTeamBotConfigured() {
  return Boolean(token());
}

export function validHour(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 23;
}

export function validTz(value: unknown): value is string {
  return typeof value === "string" && TIMEZONES.some((zone) => zone.id === value);
}

/** Un tag Telegram accepté : « @pseudo » ou l'identifiant numérique d'un compte. */
export function cleanTg(value: unknown) {
  const text = typeof value === "string" ? value.trim() : "";
  if (/^\d{3,15}$/.test(text)) return text;
  const name = text.replace(/^@/, "");
  return /^[A-Za-z0-9_]{4,32}$/.test(name) ? `@${name}` : "";
}

function person(raw: unknown, fallback: TeamPerson): TeamPerson {
  const entry = (raw ?? {}) as Partial<TeamPerson>;
  return {
    tg: typeof entry.tg === "string" ? cleanTg(entry.tg) : fallback.tg,
    tz: validTz(entry.tz) ? entry.tz : fallback.tz,
    finalHour: validHour(entry.finalHour) ? entry.finalHour : fallback.finalHour,
    lang: entry.lang === "en" || entry.lang === "fr" ? entry.lang : fallback.lang,
  };
}

export function personFor(state: TeamTelegramState, memberId: string): TeamPerson {
  return state.people[memberId] ?? DEFAULT_PEOPLE[memberId] ?? { tg: "", tz: TEAM_TZ, finalHour: 23, lang: state.lang };
}

export async function readTeamTelegram(): Promise<TeamTelegramState> {
  if (holder.data) return holder.data;
  let raw: Partial<TeamTelegramState> = {};
  try {
    raw = JSON.parse(await readFile(FILE, "utf8")) as Partial<TeamTelegramState>;
  } catch {
    raw = {};
  }
  const people: Record<string, TeamPerson> = {};
  const rawPeople = raw.people && typeof raw.people === "object" ? raw.people : {};
  for (const id of new Set([...Object.keys(DEFAULT_PEOPLE), ...Object.keys(rawPeople)])) {
    people[id] = person((rawPeople as Record<string, unknown>)[id], DEFAULT_PEOPLE[id] ?? { tg: "", tz: TEAM_TZ, finalHour: 23, lang: "fr" });
  }
  holder.data = {
    chatId: typeof raw.chatId === "string" && raw.chatId ? raw.chatId : null,
    chatTitle: typeof raw.chatTitle === "string" ? raw.chatTitle : null,
    lang: raw.lang === "en" ? "en" : "fr",
    morningHour: validHour(raw.morningHour) ? raw.morningHour : 9,
    eveningHour: validHour(raw.eveningHour) ? raw.eveningHour : 19,
    people,
    seen: Array.isArray(raw.seen) ? raw.seen.filter((user) => typeof user?.id === "number").slice(-50) : [],
    offset: typeof raw.offset === "number" ? raw.offset : 0,
    sent: raw.sent && typeof raw.sent === "object" ? raw.sent : {},
    lastError: typeof raw.lastError === "string" ? raw.lastError : null,
  };
  return holder.data;
}

export function changeTeamTelegram(change: (state: TeamTelegramState) => void): Promise<TeamTelegramState> {
  const run = holder.queue.then(async () => {
    const next = structuredClone(await readTeamTelegram());
    change(next);
    // On ne garde que les 120 derniers envois.
    const keys = Object.keys(next.sent).sort();
    for (const key of keys.slice(0, Math.max(0, keys.length - 120))) delete next.sent[key];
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
type From = { id: number; is_bot?: boolean; first_name?: string; last_name?: string; username?: string };
type Update = { update_id: number; message?: { chat: Chat; from?: From }; my_chat_member?: { chat: Chat; new_chat_member?: { status?: string } } };

function firstName(value: string) {
  return value.trim().split(/\s+/)[0]?.toLowerCase() ?? "";
}

/**
 * Lit ce que Telegram a pour le bot depuis la dernière fois : le groupe où il
 * est (ajouté, ou /start écrit dedans) et les gens qui lui ont écrit — un
 * membre sans tag dont le prénom correspond est relié tout seul.
 */
export async function pollUpdates(members: JournalMember[] = []) {
  const state = await readTeamTelegram();
  const res = await tg<Update[]>("getUpdates", { offset: state.offset || undefined, allowed_updates: ["message", "my_chat_member"], timeout: 0 });
  if (!res.ok) throw new Error(res.description || "Lecture Telegram impossible");
  const updates = res.result ?? [];
  if (!updates.length) return state;
  return changeTeamTelegram((next) => {
    for (const update of updates) {
      next.offset = Math.max(next.offset, update.update_id + 1);
      const chat = update.my_chat_member?.chat ?? update.message?.chat;
      if (chat && (chat.type === "group" || chat.type === "supergroup")) {
        const status = update.my_chat_member?.new_chat_member?.status;
        if (status === "left" || status === "kicked") {
          if (next.chatId === String(chat.id)) next.chatId = null;
        } else if (!process.env.TEAM_TELEGRAM_CHAT_ID?.trim()) {
          next.chatId = String(chat.id);
          next.chatTitle = chat.title ?? next.chatTitle ?? String(chat.id);
        }
      }
      const from = update.message?.from;
      if (from && !from.is_bot) {
        const name = [from.first_name, from.last_name].filter(Boolean).join(" ") || String(from.id);
        next.seen = [...next.seen.filter((user) => user.id !== from.id), { id: from.id, name, username: from.username ?? null }].slice(-50);
        // Relier tout seul : un membre sans tag qui porte le même prénom.
        for (const member of members) {
          const current = personFor(next, member.id);
          if (current.tg) continue;
          const match = firstName(member.name) === firstName(name) || (from.username && firstName(member.name) === from.username.toLowerCase());
          if (match) next.people[member.id] = { ...current, tg: from.username ? `@${from.username}` : String(from.id) };
        }
      }
    }
    if (process.env.TEAM_TELEGRAM_CHAT_ID?.trim()) next.chatId = process.env.TEAM_TELEGRAM_CHAT_ID.trim();
  });
}

/** Le mode HTML de Telegram casse sur un `&`, un `<` ou un `>` non échappé. */
function esc(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export async function sendToGroup(html: string) {
  let state = await readTeamTelegram();
  if (!state.chatId) state = await pollUpdates((await readJournal()).members);
  const chatId = state.chatId;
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

/** Le tag d'une personne : @pseudo, un lien vers son compte (sans pseudo), ou son prénom. */
function mention(state: TeamTelegramState, member: JournalMember) {
  const tag = personFor(state, member.id).tg;
  if (tag.startsWith("@")) return tag;
  if (/^\d+$/.test(tag)) return `<a href="tg://user?id=${tag}">${esc(member.name)}</a>`;
  return `<b>${esc(member.name)}</b>`;
}

const T = {
  fr: {
    morning: (day: string) => `<b>To-do du ${day}</b>`,
    evening: "<b>Point du soir</b>",
    nothing: "rien en attente",
    notWritten: "Journal pas rempli",
    allWritten: "Tout le monde a rempli son journal.",
    left: "Reste à faire",
    open: "Ouvrir le journal",
    more: (n: number) => `+ ${n} autre${n > 1 ? "s" : ""}`,
    finalHead: (who: string, h: number) => `${who}, il est ${h} h. Ce que tu as fait aujourd'hui :`,
    finalEmpty: (who: string, h: number) => `${who}, il est ${h} h. Ton journal du jour est vide : note ce que tu as fait.`,
    finalLeft: (n: number) => (n === 1 ? "Il te reste 1 tâche." : `Il te reste ${n} tâches.`),
    finalNoLeft: "Plus rien dans ta to-do.",
    update: "Mettre à jour mon journal",
    hello: "Bot de l'équipe branché : la to-do le matin, un point le soir, un rappel à 23 h pour chacun et le bilan à 23 h 59.",
    recap: (day: string) => `<b>Bilan du ${day}</b>`,
    nothingDone: "rien noté",
    next: "<b>Prochaines actions</b>",
    noNext: "Aucune tâche en attente.",
  },
  en: {
    morning: (day: string) => `<b>To-do for ${day}</b>`,
    evening: "<b>Evening check</b>",
    nothing: "nothing pending",
    notWritten: "Journal not filled in",
    allWritten: "Everyone has filled in their journal.",
    left: "Still to do",
    open: "Open the journal",
    more: (n: number) => `+ ${n} more`,
    finalHead: (who: string, h: number) => `${who}, it's ${h}:00. What you did today:`,
    finalEmpty: (who: string, h: number) => `${who}, it's ${h}:00. Your journal for today is empty: write down what you did.`,
    finalLeft: (n: number) => (n === 1 ? "1 task left." : `${n} tasks left.`),
    finalNoLeft: "Nothing left on your to-do.",
    update: "Update my journal",
    hello: "Team bot connected: to-do in the morning, an evening check, an 11 pm reminder for everyone and the daily recap at 11:59 pm.",
    recap: (day: string) => `<b>Recap for ${day}</b>`,
    nothingDone: "nothing written",
    next: "<b>Next actions</b>",
    noNext: "No pending tasks.",
  },
};

function dayTitle(day: string, lang: TeamLang) {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString(lang === "en" ? "en-US" : "fr-FR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
}

function journalUrl(day?: string) {
  const base = process.env.PUBLIC_BASE_URL?.trim().replace(/\/+$/, "") || "https://www.mabillmafia.com";
  return `${base}/journal${day ? `?day=${day}` : ""}`;
}

const MAX_ITEMS = 6;

function openTodos(journal: JournalState, memberId: string) {
  return journal.todos.filter((todo) => todo.memberId === memberId && !todo.done).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

function list(items: string[], lang: TeamLang) {
  const lines = items.slice(0, MAX_ITEMS).map((item) => `- ${esc(item)}`);
  if (items.length > MAX_ITEMS) lines.push(T[lang].more(items.length - MAX_ITEMS));
  return lines;
}

function noteLines(text: string) {
  return text
    .split("\n")
    .map((line) => line.replace(/^\s*[•\-*]\s*/, "").trim())
    .filter(Boolean);
}

/** Le message du groupe : la to-do du matin, ou le point du soir. Court. */
export function buildMessage(journal: JournalState, tgState: TeamTelegramState, slot: Slot, day: string) {
  const lang = tgState.lang;
  const t = T[lang];
  if (slot === "morning") {
    const blocks = journal.members.map((member) => {
      const open = openTodos(journal, member.id);
      if (!open.length) return `${mention(tgState, member)} : ${t.nothing}`;
      return [`${mention(tgState, member)} (${open.length})`, ...list(open.map((todo) => todo.text), lang)].join("\n");
    });
    return [t.morning(esc(dayTitle(day, lang))), ...blocks, `<a href="${journalUrl(day)}">${t.open}</a>`].join("\n\n");
  }
  const missing = journal.members.filter((member) => !noteLines(journal.days[day]?.notes[member.id] ?? "").length);
  const left = journal.members.map((member) => ({ member, count: openTodos(journal, member.id).length })).filter((entry) => entry.count > 0);
  const lines = [t.evening, missing.length ? `${t.notWritten} : ${missing.map((member) => mention(tgState, member)).join(", ")}` : t.allWritten];
  if (left.length) lines.push(`${t.left} : ${left.map(({ member, count }) => `${esc(member.name)} ${count}`).join(" · ")}`);
  lines.push(`<a href="${journalUrl(day)}">${t.open}</a>`);
  return lines.join("\n");
}

/** Le rappel de fin de journée d'une personne, à son nom, dans sa langue. */
export function buildFinal(journal: JournalState, tgState: TeamTelegramState, member: JournalMember, day: string, hour: number) {
  const lang = personFor(tgState, member.id).lang;
  const t = T[lang];
  const who = mention(tgState, member);
  const did = noteLines(journal.days[day]?.notes[member.id] ?? "");
  const open = openTodos(journal, member.id).length;
  const lines = did.length ? [t.finalHead(who, hour), ...list(did, lang)] : [t.finalEmpty(who, hour)];
  lines.push("", open ? t.finalLeft(open) : t.finalNoLeft, `<a href="${journalUrl(day)}">${t.update}</a>`);
  return lines.join("\n");
}

/**
 * Le bilan du jour : ce que chacun a fait (ses puces et les tâches cochées ce
 * jour-là), puis les prochaines actions de chacun. Court.
 */
export function buildRecap(journal: JournalState, tgState: TeamTelegramState, day: string) {
  const lang = tgState.lang;
  const t = T[lang];
  const done = journal.members.map((member) => {
    const items = [...noteLines(journal.days[day]?.notes[member.id] ?? "")];
    for (const todo of journal.todos) {
      if (todo.memberId !== member.id || !todo.done || todo.doneDay !== day) continue;
      if (!items.some((item) => item.toLowerCase() === todo.text.trim().toLowerCase())) items.push(todo.text.trim());
    }
    return items.length ? [mention(tgState, member), ...list(items, lang)].join("\n") : `${mention(tgState, member)} : ${t.nothingDone}`;
  });
  const next = journal.members
    .map((member) => ({ member, open: openTodos(journal, member.id) }))
    .filter((entry) => entry.open.length)
    .map(({ member, open }) => `${esc(member.name)} : ${open.slice(0, 3).map((todo) => esc(todo.text)).join(" ; ")}${open.length > 3 ? ` (+${open.length - 3})` : ""}`);
  return [t.recap(esc(dayTitle(day, lang))), ...done, [t.next, ...(next.length ? next : [t.noNext])].join("\n")].join("\n\n");
}

/** Envoie le bilan d'un jour (heure de Dubaï) dans le groupe. */
export async function sendRecap(day: string, now = new Date()) {
  const [journal, state] = await Promise.all([readJournal(), readTeamTelegram()]);
  await sendToGroup(buildRecap(journal, state, day));
  await changeTeamTelegram((next) => {
    next.sent[`${day}:recap`] = now.toISOString();
    next.lastError = null;
  });
}

/**
 * Le jour dont le bilan est dû : à 23 h 59 (Dubaï) celui du jour ; un serveur
 * redémarré pile à ce moment le rattrape jusqu'à 3 h du matin.
 */
function recapDue(now: Date) {
  const [h, m] = new Intl.DateTimeFormat("en-GB", { timeZone: TEAM_TZ, hour: "2-digit", minute: "2-digit", hour12: false })
    .format(now)
    .split(":")
    .map(Number);
  const today = dayIn(now);
  if (h % 24 === 23 && m >= 59) return today;
  if (h % 24 < 3) return shiftDay(today, -1);
  return null;
}

/** Envoie un rappel du groupe tout de suite (bouton de test de l'admin, ou l'horloge). */
export async function sendReminder(slot: Slot, now = new Date()) {
  const [journal, state] = await Promise.all([readJournal(), readTeamTelegram()]);
  const day = dayIn(now);
  await sendToGroup(buildMessage(journal, state, slot, day));
  await changeTeamTelegram((next) => {
    next.sent[`${day}:${slot}`] = now.toISOString();
    next.lastError = null;
  });
}

/** Envoie le rappel de fin de journée d'une personne (son jour à elle, dans son fuseau). */
export async function sendFinal(memberId: string, now = new Date()) {
  const [journal, state] = await Promise.all([readJournal(), readTeamTelegram()]);
  const member = journal.members.find((entry) => entry.id === memberId);
  if (!member) throw new Error("Personne introuvable");
  const settings = personFor(state, memberId);
  const day = dayIn(now, settings.tz);
  await sendToGroup(buildFinal(journal, state, member, day, settings.finalHour));
  await changeTeamTelegram((next) => {
    next.sent[`${day}:final:${memberId}`] = now.toISOString();
    next.lastError = null;
  });
}

function hourIn(now: Date, timeZone: string) {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", hour12: false }).format(now)) % 24;
}

/** Dû si l'heure est passée depuis moins de 3 h (un serveur redémarré rattrape, mais pas au milieu de la nuit). */
function due(now: Date, timeZone: string, at: number) {
  const h = hourIn(now, timeZone);
  return h >= at && h < at + 3;
}

/** Appelée chaque minute : lit Telegram, puis envoie ce qui est dû et pas encore parti. */
export async function runTeamReminders(now = new Date()) {
  if (!isTeamBotConfigured() || holder.running) return;
  holder.running = true;
  try {
    const journal = await readJournal();
    const hadChat = Boolean((await readTeamTelegram()).chatId);
    let state = await pollUpdates(journal.members).catch(() => readTeamTelegram());
    if (!hadChat && state.chatId) await sendToGroup(T[state.lang].hello).catch(() => undefined);
    if (!state.chatId) return;

    const fail = (error: unknown) =>
      changeTeamTelegram((next) => {
        next.lastError = error instanceof Error ? error.message : String(error);
      });

    const day = dayIn(now);
    for (const slot of ["morning", "evening"] as Slot[]) {
      const at = slot === "morning" ? state.morningHour : state.eveningHour;
      if (due(now, TEAM_TZ, at) && !state.sent[`${day}:${slot}`]) {
        await sendReminder(slot, now).catch(fail);
        state = await readTeamTelegram();
      }
    }
    const recapDay = recapDue(now);
    if (recapDay && !state.sent[`${recapDay}:recap`]) {
      await sendRecap(recapDay, now).catch(fail);
      state = await readTeamTelegram();
    }
    for (const member of journal.members) {
      const settings = personFor(state, member.id);
      const own = dayIn(now, settings.tz);
      if (due(now, settings.tz, settings.finalHour) && !state.sent[`${own}:final:${member.id}`]) {
        await sendFinal(member.id, now).catch(fail);
        state = await readTeamTelegram();
      }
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
