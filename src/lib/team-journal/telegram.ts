import { mkdir, readFile, rename, writeFile } from "fs/promises";
import path from "path";
import { STORAGE_ROOT } from "@/lib/storage-root";
import { readJournal } from "@/lib/team-journal/store";
import { dayIn, shiftDay, TEAM_TZ, type JournalMember, type JournalState } from "@/lib/team-journal/types";

/**
 * Le bot Telegram du groupe de l'équipe. Il ne lit pas la conversation (mode
 * « privacy » de Telegram laissé actif) : il poste des rappels courts.
 *  - le matin (heure de Dubaï) : la to-do de chacun ;
 *  - à 23 h (Dubaï) : le bilan du jour — les tâches que chacun a cochées, puis
 *    ce qu'il lui reste ;
 *  - tout de suite, à chaque tâche ajoutée : qui l'a donnée à qui (les deux
 *    tagués), ou qui se l'est donnée.
 * Chacun est tagué : @pseudo, ou par son compte Telegram quand il n'a pas de
 * pseudo — il suffit qu'il écrive /start@<bot> dans le groupe. Kelly : @kellymiguez.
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
  kelly: { tg: "@kellymiguez", tz: "Asia/Dubai", finalHour: 23, lang: "fr" },
  blair: { tg: "@blaircllw", tz: "Asia/Dubai", finalHour: 23, lang: "fr" },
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
    // Un tag vide sur le disque reprend celui par défaut (Kelly : @kellymiguez depuis le 13/12/2026).
    tg: (typeof entry.tg === "string" ? cleanTg(entry.tg) : "") || fallback.tg,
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
  // Le réseau vers Telegram coupe parfois (« fetch failed ») : trois essais avant d'abandonner.
  const call = () =>
    fetch(`${API}/bot${key}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
  let res: Response | null = null;
  for (let attempt = 0; !res; attempt += 1) {
    try {
      res = await call();
    } catch (error) {
      if (attempt >= 2) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt === 0 ? 2_000 : 6_000));
    }
  }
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
    hello: "Bot de l'équipe branché : la to-do le matin, et à 23 h le bilan des tâches cochées dans la journée.",
    recap: (day: string) => `<b>Bilan du ${day}</b>`,
    nothingDone: "aucune tâche cochée",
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
    hello: "Team bot connected: to-do in the morning, and at 11 pm the recap of the tasks checked off that day.",
    recap: (day: string) => `<b>Recap for ${day}</b>`,
    nothingDone: "no task checked off",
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

/**
 * Les messages du groupe sont en double : 🇺🇸 anglais (Alexander) puis 🇫🇷
 * français. Chaque tâche ou puce y est réduite à l'essentiel et traduite par le
 * modèle texte de Kie ; s'il ne répond pas, le texte d'origine est gardé (coupé).
 */
type Pair = { en: string; fr: string };
type Tr = (text: string, lang: TeamLang) => string;
const pairCache = new Map<string, Pair>();
const SHORT = 90;

function clip(text: string) {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > SHORT ? `${clean.slice(0, SHORT - 1).trimEnd()}…` : clean;
}

async function translateAll(texts: string[], timeoutMs = 45_000): Promise<Tr> {
  const wanted = () => [...new Set(texts.map((text) => text.trim()).filter((text) => text && !pairCache.has(text)))];
  const deadline = Date.now() + timeoutMs;
  // Deux essais : le modèle texte de Kie rate parfois un appel isolé.
  for (let attempt = 0; attempt < 2 && wanted().length && deadline - Date.now() > 5_000; attempt += 1) {
    const todo = wanted();
    try {
      const { askText } = await import("@/lib/kie");
      const system =
        "You shorten and translate task lines for a team chat. For each input line, return its essential meaning in at most 12 words, " +
        "once in English and once in French. Keep names, company names, domains, amounts and numbers exactly. No emojis, no trailing period. " +
        'Answer with JSON only: an array of {"en": string, "fr": string}, same order and same length as the input.';
      const answer = await Promise.race([
        askText(JSON.stringify(todo), system, 2000),
        new Promise<string>((_, reject) => setTimeout(() => reject(new Error("timeout")), deadline - Date.now())),
      ]);
      const json = JSON.parse(answer.slice(answer.indexOf("["), answer.lastIndexOf("]") + 1)) as Partial<Pair>[];
      if (Array.isArray(json) && json.length === todo.length) {
        todo.forEach((text, index) => {
          const pair = json[index];
          if (pair && typeof pair.en === "string" && typeof pair.fr === "string" && pair.en.trim() && pair.fr.trim()) {
            pairCache.set(text, { en: pair.en.trim(), fr: pair.fr.trim() });
          }
        });
      }
    } catch {
      // Kie indisponible : nouvel essai, sinon on garde le texte d'origine.
    }
  }
  if (pairCache.size > 2000) pairCache.clear();
  return (text, lang) => pairCache.get(text.trim())?.[lang] ?? clip(text);
}

const FLAG: Record<TeamLang, string> = { en: "🇺🇸", fr: "🇫🇷" };

/** Les deux moitiés d'un message, anglais puis français, et le lien du journal une seule fois. */
function twoLanguages(build: (lang: TeamLang) => string, link: string) {
  return [`${FLAG.en} ${build("en")}`, `${FLAG.fr} ${build("fr")}`, link].join("\n\n");
}

/** Le nom à afficher : tagué dans la partie anglaise, en gras dans la française (une seule notification). */
function nameIn(tgState: TeamTelegramState, member: JournalMember, lang: TeamLang) {
  return lang === "en" ? mention(tgState, member) : `<b>${esc(member.name)}</b>`;
}

function trList(items: string[], lang: TeamLang, tr: Tr) {
  return list(items.map((item) => tr(item, lang)), lang);
}

/** Le message du groupe : la to-do du matin, ou le point du soir. Court, en deux langues. */
export async function buildMessage(journal: JournalState, tgState: TeamTelegramState, slot: Slot, day: string) {
  const link = `<a href="${journalUrl(day)}">${T.en.open} · ${T.fr.open}</a>`;
  if (slot === "morning") {
    const open = journal.members.map((member) => ({ member, todos: openTodos(journal, member.id).map((todo) => todo.text) }));
    const tr = await translateAll(open.flatMap((entry) => entry.todos.slice(0, MAX_ITEMS)));
    return twoLanguages((lang) => {
      const t = T[lang];
      const blocks = open.map(({ member, todos }) =>
        todos.length ? [`${nameIn(tgState, member, lang)} (${todos.length})`, ...trList(todos, lang, tr)].join("\n") : `${nameIn(tgState, member, lang)} : ${t.nothing}`,
      );
      return [t.morning(esc(dayTitle(day, lang))), ...blocks].join("\n\n");
    }, link);
  }
  const missing = journal.members.filter((member) => !noteLines(journal.days[day]?.notes[member.id] ?? "").length);
  const left = journal.members.map((member) => ({ member, count: openTodos(journal, member.id).length })).filter((entry) => entry.count > 0);
  return twoLanguages((lang) => {
    const t = T[lang];
    const lines = [t.evening, missing.length ? `${t.notWritten} : ${missing.map((member) => nameIn(tgState, member, lang)).join(", ")}` : t.allWritten];
    if (left.length) lines.push(`${t.left} : ${left.map(({ member, count }) => `${esc(member.name)} ${count}`).join(" · ")}`);
    return lines.join("\n");
  }, link);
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
 * Le bilan du jour : les tâches que chacun a cochées ce jour-là, puis les
 * prochaines actions de chacun. Court, en deux langues.
 */
export async function buildRecap(journal: JournalState, tgState: TeamTelegramState, day: string) {
  const done = journal.members.map((member) => ({
    member,
    items: journal.todos
      .filter((todo) => todo.memberId === member.id && todo.done && todo.doneDay === day)
      .sort((a, b) => (a.doneAt ?? "").localeCompare(b.doneAt ?? ""))
      .map((todo) => todo.text.trim())
      .filter(Boolean),
  }));
  const next = journal.members.map((member) => ({ member, open: openTodos(journal, member.id).map((todo) => todo.text) })).filter((entry) => entry.open.length);
  const tr = await translateAll([...done.flatMap((entry) => entry.items.slice(0, MAX_ITEMS)), ...next.flatMap((entry) => entry.open.slice(0, 3))]);
  return twoLanguages((lang) => {
    const t = T[lang];
    const did = done.map(({ member, items }) =>
      items.length ? [nameIn(tgState, member, lang), ...trList(items, lang, tr)].join("\n") : `${nameIn(tgState, member, lang)} : ${t.nothingDone}`,
    );
    const actions = next.map(
      ({ member, open }) => `${esc(member.name)} : ${open.slice(0, 3).map((text) => esc(tr(text, lang))).join(" ; ")}${open.length > 3 ? ` (+${open.length - 3})` : ""}`,
    );
    return [t.recap(esc(dayTitle(day, lang))), ...did, [t.next, ...(actions.length ? actions : [t.noNext])].join("\n")].join("\n\n");
  }, `<a href="${journalUrl(day)}">${T.en.open} · ${T.fr.open}</a>`);
}

/**
 * Une tâche ajoutée part tout de suite dans le groupe : « @mady, @alexander
 * t'a donné une tâche », ou « @mady s'est donné une tâche ». Les tâches
 * ajoutées d'affilée (même auteur, même personne, moins de 15 s d'écart) sont regroupées en un seul
 * message ; une tâche supprimée entre-temps n'est pas annoncée, une tâche
 * modifiée l'est avec son nouveau texte.
 */
const TASK_BATCH_MS = 15_000;
type TaskBatch = { memberId: string; creatorId: string | null; creatorName: string; ids: string[]; timer: ReturnType<typeof setTimeout> | null };
const taskQueue = ((globalThis as typeof globalThis & { __msgateTaskQueue?: { chain: Promise<void> } }).__msgateTaskQueue ??= { chain: Promise.resolve() });
const taskHolder = ((globalThis as typeof globalThis & { __msgateTaskNotify?: Map<string, TaskBatch> }).__msgateTaskNotify ??= new Map<string, TaskBatch>());

export function buildTaskAdded(tgState: TeamTelegramState, member: JournalMember, creator: JournalMember | null, creatorName: string, texts: string[], tr: Tr) {
  const self = creator?.id === member.id;
  const by = (lang: TeamLang) => (creator ? nameIn(tgState, creator, lang) : `<b>${esc(creatorName)}</b>`);
  const n = texts.length;
  return twoLanguages((lang) => {
    const head =
      lang === "en"
        ? self
          ? `${by(lang)} gave themselves ${n === 1 ? "a task" : `${n} tasks`}:`
          : `${nameIn(tgState, member, lang)}, ${by(lang)} gave you ${n === 1 ? "a task" : `${n} tasks`}:`
        : self
          ? `${by(lang)} s'est donné ${n === 1 ? "une tâche" : `${n} tâches`} :`
          : `${nameIn(tgState, member, lang)}, ${by(lang)} t'a donné ${n === 1 ? "une tâche" : `${n} tâches`} :`;
    return [head, ...trList(texts, lang, tr)].join("\n");
  }, `<a href="${journalUrl()}">${T.en.open} · ${T.fr.open}</a>`);
}

async function flushTaskBatch(key: string) {
  const batch = taskHolder.get(key);
  taskHolder.delete(key);
  if (!batch || !isTeamBotConfigured()) return;
  try {
    const [journal, state] = await Promise.all([readJournal(), readTeamTelegram()]);
    const member = journal.members.find((item) => item.id === batch.memberId);
    const texts = batch.ids.map((id) => journal.todos.find((todo) => todo.id === id)?.text.trim() ?? "").filter(Boolean);
    if (!member || !texts.length) return;
    const creator = journal.members.find((item) => item.id === batch.creatorId) ?? null;
    const tr = await translateAll(texts.slice(0, MAX_ITEMS), 35_000);
    await sendToGroup(buildTaskAdded(state, member, creator, batch.creatorName, texts, tr));
  } catch (error) {
    await changeTeamTelegram((next) => {
      next.lastError = error instanceof Error ? error.message : String(error);
    }).catch(() => undefined);
  }
}

export function notifyTaskAdded(task: { id: string; memberId: string; creatorId: string | null; creatorName: string }) {
  if (!isTeamBotConfigured()) return;
  // Depuis le 17/12/2026, les tâches que Mady ajoute ne sont plus annoncées une à une (trop de messages) :
  // elle envoie le récap des to-do d'un bouton, quand elle a fini.
  if (task.creatorId === "mady") return;
  const key = `${task.creatorId ?? task.creatorName}>${task.memberId}`;
  const batch = taskHolder.get(key) ?? { memberId: task.memberId, creatorId: task.creatorId, creatorName: task.creatorName, ids: [], timer: null };
  batch.ids.push(task.id);
  if (batch.timer) clearTimeout(batch.timer);
  // Une annonce à la fois : des appels Kie en parallèle échouent souvent.
  batch.timer = setTimeout(() => {
    taskQueue.chain = taskQueue.chain.then(() => flushTaskBatch(key));
  }, TASK_BATCH_MS);
  taskHolder.set(key, batch);
}

/**
 * Le récap des to-do, envoyé d'un bouton par Mady : pour chacun (Mady exceptée),
 * tagué, tout ce qui lui reste à faire. Court, en deux langues.
 */
const RECAP_ITEMS = 15;
export async function buildTodoRecap(journal: JournalState, tgState: TeamTelegramState, senderId: string, onlyId?: string) {
  const people = journal.members
    .filter((member) => (onlyId ? member.id === onlyId : member.id !== senderId))
    .map((member) => ({ member, open: openTodos(journal, member.id).map((todo) => todo.text.trim()).filter(Boolean) }));
  const tr = await translateAll(people.flatMap((entry) => entry.open.slice(0, RECAP_ITEMS)));
  return twoLanguages((lang) => {
    const head = onlyId
      ? lang === "en"
        ? "<b>Here is what you have to do.</b>\nHandle it as fast as possible."
        : "<b>Voici ce que tu as à faire.</b>\nÀ traiter le plus rapidement possible."
      : lang === "en"
        ? "<b>To-do recap: here is what you have to do.</b>\nHandle it as fast as possible."
        : "<b>Récap des to-do : voici ce que vous avez à faire.</b>\nÀ traiter le plus rapidement possible.";
    const blocks = people.map(({ member, open }) => {
      if (!open.length) return `${nameIn(tgState, member, lang)} : ${T[lang].nothing}`;
      const lines = open.slice(0, RECAP_ITEMS).map((text) => `- ${esc(tr(text, lang))}`);
      if (open.length > RECAP_ITEMS) lines.push(T[lang].more(open.length - RECAP_ITEMS));
      return [`${nameIn(tgState, member, lang)} (${open.length})`, ...lines].join("\n");
    });
    return [head, ...blocks].join("\n\n");
  }, `<a href="${journalUrl()}">${T.en.open} · ${T.fr.open}</a>`);
}

/** Le récap des to-do dans le groupe : tout le monde, ou une seule personne (onlyId), taguée. */
export async function sendTodoRecap(senderId: string, onlyId?: string, now = new Date()) {
  const [journal, state] = await Promise.all([readJournal(), readTeamTelegram()]);
  if (onlyId && !journal.members.some((member) => member.id === onlyId)) throw new Error("Personne introuvable");
  await sendToGroup(await buildTodoRecap(journal, state, senderId, onlyId));
  await changeTeamTelegram((next) => {
    next.sent[`todo-recap:${onlyId ? `${onlyId}:` : ""}${now.toISOString()}`] = now.toISOString();
    next.lastError = null;
  });
}

/** Envoie le bilan d'un jour (heure de Dubaï) dans le groupe. */
export async function sendRecap(day: string, now = new Date()) {
  const [journal, state] = await Promise.all([readJournal(), readTeamTelegram()]);
  await sendToGroup(await buildRecap(journal, state, day));
  await changeTeamTelegram((next) => {
    next.sent[`${day}:recap`] = now.toISOString();
    next.lastError = null;
  });
}

/**
 * Le jour dont le bilan est dû : à 23 h (Dubaï) celui du jour ; un serveur
 * redémarré à ce moment le rattrape jusqu'à 3 h du matin.
 */
function recapDue(now: Date) {
  const h = hourIn(now, TEAM_TZ);
  const today = dayIn(now);
  if (h === 23) return today;
  if (h < 3) return shiftDay(today, -1);
  return null;
}

/** Envoie un rappel du groupe tout de suite (bouton de test de l'admin, ou l'horloge). */
export async function sendReminder(slot: Slot, now = new Date()) {
  const [journal, state] = await Promise.all([readJournal(), readTeamTelegram()]);
  const day = dayIn(now);
  await sendToGroup(await buildMessage(journal, state, slot, day));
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

    // Depuis le 15/12/2026 : la to-do le matin et le bilan des tâches cochées à 23 h, rien d'autre
    // (plus de point du soir ni de rappel « remplis ton journal » : le journal n'est plus que des to-do).
    const day = dayIn(now);
    if (due(now, TEAM_TZ, state.morningHour) && !state.sent[`${day}:morning`]) {
      await sendReminder("morning", now).catch(fail);
      state = await readTeamTelegram();
    }
    const recapDay = recapDue(now);
    if (recapDay && !state.sent[`${recapDay}:recap`]) await sendRecap(recapDay, now).catch(fail);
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
