import { NextResponse } from "next/server";
import { sessionFromRequest } from "@/lib/auth/request";
import { botName, changeTeamTelegram, discoverGroup, isTeamBotConfigured, readTeamTelegram, sendReminder } from "@/lib/team-journal/telegram";

export const dynamic = "force-dynamic";

/** Réglages du bot Telegram de l'équipe : réservés à l'admin. Le jeton ne sort jamais du serveur. */

async function status() {
  const state = await readTeamTelegram();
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
    lastError: state.lastError,
    lastSent: Object.entries(state.sent).sort(([a], [b]) => b.localeCompare(a))[0] ?? null,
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

type Body = { action?: unknown; lang?: unknown; morningHour?: unknown; eveningHour?: unknown };

export async function POST(request: Request) {
  const denied = admin(request);
  if (denied) return denied;
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Requête illisible" }, { status: 400 });
  }
  try {
    switch (body.action) {
      case "discover": {
        const found = await discoverGroup();
        if (!found) return NextResponse.json({ error: "Aucun groupe trouvé : ajoute le bot au groupe puis écris /start dedans, et réessaie" }, { status: 404 });
        break;
      }
      case "send-morning":
      case "send-evening":
        await sendReminder(body.action === "send-morning" ? "morning" : "evening");
        break;
      case "settings": {
        const valid = (value: unknown) => typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 23;
        await changeTeamTelegram((state) => {
          if (body.lang === "fr" || body.lang === "en") state.lang = body.lang;
          if (valid(body.morningHour)) state.morningHour = body.morningHour as number;
          if (valid(body.eveningHour)) state.eveningHour = body.eveningHour as number;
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
