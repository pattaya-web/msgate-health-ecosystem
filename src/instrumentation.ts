/**
 * Au démarrage du serveur : la copie de secours planifiée (src/lib/backup.ts).
 * Seulement côté Node — elle lit et écrit le disque.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Le compteur des appels vers Meta (limite « development_access ») : /api/meta/usage.
    const { installMetaUsageLog } = await import("@/lib/meta/usage-log");
    installMetaUsageLog();
    const { startBackupScheduler } = await import("@/lib/backup");
    startBackupScheduler();
    // Mails et SMS automatiques aux prospects d'IBOState (confirmation, rappels, après le call).
    const { startAutoMessages } = await import("@/lib/closer/auto-messages");
    startAutoMessages();
    // Bilan des leads IBO à 23 h (Dubaï) dans le groupe Telegram Leads IBO.
    const { startLeadsReport } = await import("@/lib/closer/leads-report");
    startLeadsReport();
    // Rappels du journal d'équipe dans le groupe Telegram (9 h et 19 h, heure de Dubaï).
    const { startTeamReminders } = await import("@/lib/team-journal/telegram");
    startTeamReminders();
    // Relais : la file d'envoi des boîtes de prospection et la relève IMAP.
    const { startRelais } = await import("@/lib/relais/sender");
    startRelais();
    const { startImageQueue } = await import("@/lib/ecom-sites/image-queue");
    startImageQueue();
  }
}
