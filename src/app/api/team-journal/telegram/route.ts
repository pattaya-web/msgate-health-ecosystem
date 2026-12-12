import { NextResponse } from "next/server";
import { sessionFromRequest } from "@/lib/auth/request";
import { readJournal } from "@/lib/team-journal/store";
import { dayIn } from "@/lib/team-journal/types";
import {
  botName,
  changeTeamTelegram,
  cleanTg,
  isTeamBotConfigured,
  personFor,
  pollUpdates,
  readTeamTelegram,
  sendFinal,
  sendRecap,
  sendReminder,
  TIMEZONES,
  validHour,
  validTz,
} from "@/lib/team-journal/telegram";

export const dynamic = "force-dynamic";

/** Réglages du bot Telegram de l'équipe : réservés à l'admin. Le jeton ne sort jamais du serveur. */

async function status() {
  const [state, journal] = await Promise.all([readTeamTelegram(), readJournal()]);
  let bot: string | null = null;
  let botError: string | null = null;
  if (isTeamBotConfigured()) {
    try {
      bot = await botName();
    } catch (error) {
      botError = error instanceof Error ? error.message : String(error);
    }
  }
  return {
    configured: isTeamBotConfigured(),
    bot,
    botError,
    chatTitle: state.chatTitle,
    hasChat: Boolean(state.chatId),
    lang: state.lang,
    morningHour: state.morningHour,
    eveningHour: state.eveningHour,
    people: journal.members.map((member) => ({ id: member.id, name: member.name, ...personFor(state, member.id) })),
    seen: state.seen,
    timezones: TIMEZONES,
    lastError: state.lastError,
    lastSent: Object.entries(state.sent).sort(([, a], [, b]) => b.localeCompare(a))[0] ?? null,
  };
}

function admin(request: Request) {
  const session = sessionFromRequest(request);
  if (!session) return NextResponse.json({ error: "Connexion requise" }, { status: 401 });
  if (session.role !== "admin") return NextResponse.json({ error: "Réservé à l'admin" }, { status: 403 });
  return null;
}

export async function GET(request: Request) {
  const denied = admin(request);
  if (denied) return denied;
  return NextResponse.json(await status());
}

type Body = {
  action?: unknown;
  lang?: unknown;
  morningHour?: unknown;
  eveningHour?: unknown;
  memberId?: unknown;
  tg?: unknown;
  tz?: unknown;
  finalHour?: unknown;
};

export async function POST(request: Request) {
  const denied = admin(request);
  if (denied) return denied;
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Requête illisible" }, { status: 400 });
  }
  const memberId = typeof body.memberId === "string" ? body.memberId : "";
  try {
    switch (body.action) {
      case "poll": {
        const state = await pollUpdates((await readJournal()).members);
        if (!state.chatId) return NextResponse.json({ error: "Aucun groupe trouvé : ajoute le bot au groupe puis écris /start dedans, et réessaie" }, { status: 404 });
        break;
      }
      case "send-morning":
      case "send-evening":
        await sendReminder(body.action === "send-morning" ? "morning" : "evening");
        break;
      case "send-recap":
        await sendRecap(dayIn(new Date()));
        break;
      case "send-final":
        await sendFinal(memberId);
        break;
      case "settings":
        await changeTeamTelegram((state) => {
          if (body.lang === "fr" || body.lang === "en") state.lang = body.lang;
          if (validHour(body.morningHour)) state.morningHour = body.morningHour;
          if (validHour(body.eveningHour)) state.eveningHour = body.eveningHour;
        });
        break;
      case "person": {
        if (!(await readJournal()).members.some((member) => member.id === memberId)) return NextResponse.json({ error: "Personne introuvable" }, { status: 404 });
        await changeTeamTelegram((state) => {
          const current = personFor(state, memberId);
          state.people[memberId] = {
            tg: body.tg === undefined ? current.tg : cleanTg(body.tg),
            tz: validTz(body.tz) ? body.tz : current.tz,
            finalHour: validHour(body.finalHour) ? body.finalHour : current.finalHour,
            lang: body.lang === "fr" || body.lang === "en" ? body.lang : current.lang,
          };
        });
        break;
      }
      default:
        return NextResponse.json({ error: "Action inconnue" }, { status: 400 });
    }
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Action impossible" }, { status: 502 });
  }
  return NextResponse.json(await status());
}
