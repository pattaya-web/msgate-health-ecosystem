"use client";

import * as React from "react";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { GenerationWatcher } from "@/components/layout/generation-watcher";
import { MobileNav } from "@/components/layout/mobile-nav";
import { NavProgress } from "@/components/layout/nav-progress";
import { RefreshButton } from "@/components/layout/refresh-button";
import { Sidebar, currentPage, isHiddenFor, type MenuKind } from "@/components/layout/sidebar";
import { EnvBadge } from "@/components/layout/env-badge";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { TimezoneClocks } from "@/components/layout/timezone-clocks";
import { useAuth } from "@/lib/auth/auth-context";
import { RESTRICTED_ACCOUNTS, restrictedAccount } from "@/lib/auth/restricted";
import { ShellSkeleton } from "@/components/shared/page-states";
import { cn } from "@/lib/utils";

const SIDEBAR_KEY = "msgate-sidebar-open";
const ASSOCIATE_HOME = "/associate";
const ASSISTANT_HOME = "/noah";
const CLOSER_HOME = "/closer";
/** Les autres pages ouvertes à l'associé : le Meta Ads Manager et l'uploader, filtrés sur ses comptes côté serveur. */
const ASSOCIATE_EXTRA = ["/pilotage", "/ads", "/ads-uploader", "/studio-ia", "/drive", "/factures", "/studio/video", "/download-tiktok", "/product-images", "/spyshop", "/sav"];

type ViewTransitionProps = {
  children: React.ReactNode;
  name?: string;
  default?: string;
};

/**
 * React expose `ViewTransition` sous ce nom dans le canal canary que Next
 * embarque, et sous `unstable_ViewTransition` sur les builds stables. On
 * prend celui qui existe ; à défaut le contenu s'affiche sans animation.
 */
const ViewTransition: React.ComponentType<ViewTransitionProps> =
  ((React as unknown as Record<string, unknown>).ViewTransition as
    | React.ComponentType<ViewTransitionProps>
    | undefined) ??
  ((React as unknown as Record<string, unknown>).unstable_ViewTransition as
    | React.ComponentType<ViewTransitionProps>
    | undefined) ??
  (({ children }) => <>{children}</>);

function initials(name: string | undefined) {
  if (!name) return "G";
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading, isAdmin, isAssociate, isAssistant, isCloser, previewAssociate, setPreviewAssociate, viewAs, setViewAs, viewEmail } = useAuth();
  // Un compte à périmètre réduit (Blair), ou l'admin dans sa vue : sa page d'accueil quand une page lui est fermée.
  const restrictedHome = restrictedAccount(viewEmail)?.home;
  const viewing = viewAs ? restrictedAccount(viewAs) : null;
  const router = useRouter();
  const pathname = usePathname();
  // L'assistante (Noah) : sa page de tâches et l'espace Moosha, rien d'autre.
  const assistantAllowed = pathname === ASSISTANT_HOME || pathname?.startsWith(`${ASSISTANT_HOME}/`) || pathname === "/moosha" || pathname?.startsWith("/moosha/");
  // Un associé n'a qu'une page : ailleurs, on le ramène dessus sans rien monter (les autres écrans lui répondraient 403).
  const confined =
    // Un closer : son agenda seulement.
    (isCloser && !(pathname === CLOSER_HOME || pathname?.startsWith(`${CLOSER_HOME}/`) || pathname === "/journal")) ||
    (isAssistant && !assistantAllowed) ||
    // Les pages retirées à ce compte (Process, Ecosystem pour Alexander) : retour à l'accueil.
    isHiddenFor(viewEmail, pathname ?? "") ||
    (isAssociate &&
      !(pathname === ASSOCIATE_HOME || pathname?.startsWith(`${ASSOCIATE_HOME}/`) || ASSOCIATE_EXTRA.some((path) => pathname === path || pathname?.startsWith(`${path}/`))));
  // Le pipeline produits est un tableau façon Airtable : il prend toute la largeur de l'écran.
  const fullContent = pathname === "/pipeline";
  const wideContent =
    pathname === "/ads" ||
    pathname?.startsWith("/ads/") ||
    pathname === "/ads-uploader" ||
    pathname?.startsWith("/ads-uploader/") ||
    pathname === "/download-tiktok" ||
    pathname?.startsWith("/download-tiktok/") ||
    pathname === "/studio" ||
    pathname?.startsWith("/studio/") ||
    pathname === "/bank-pages" ||
    pathname?.startsWith("/bank-pages/");
  const [mobileOpen, setMobileOpen] = useState(false);
  // Lu paresseusement : la barre n'est rendue qu'une fois la session relue
  // côté client, donc la valeur serveur (true) n'apparaît jamais à l'écran.
  const [desktopOpen, setDesktopOpen] = useState(() => {
    if (typeof window === "undefined") return true;
    try {
      return localStorage.getItem(SIDEBAR_KEY) !== "0";
    } catch {
      return true;
    }
  });
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  useEffect(() => {
    if (confined) router.replace(isCloser ? CLOSER_HOME : isAssistant ? ASSISTANT_HOME : restrictedHome ?? ASSOCIATE_HOME);
  }, [confined, router, isCloser, isAssistant, restrictedHome]);

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_KEY, desktopOpen ? "1" : "0");
    } catch {
      // ignore
    }
  }, [desktopOpen]);

  useEffect(() => {
    let frame = 0;
    function onScroll() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setScrolled(window.scrollY > 8));
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  if (loading || !user || confined) {
    return <ShellSkeleton />;
  }

  const menu: MenuKind = isCloser ? "closer" : isAssistant ? "assistant" : isAssociate ? "associate" : isAdmin ? "admin" : "default";
  const page = currentPage(pathname ?? "", menu);
  const container = fullContent ? "max-w-none" : wideContent ? "max-w-[100rem]" : "max-w-7xl";

  return (
    // Alison (ou l'admin en « Vue Alison ») : la peau rosé, claire ou prune selon le thème.
    // L'admin dans sa propre vue : la même peau, en bleu. Les autres rôles gardent le gris.
    <div className="app-aurora flex min-h-screen" data-skin={menu === "associate" ? "rose" : menu === "admin" ? "blue" : undefined}>
      <div
        className={cn(
          "hidden shrink-0 transition-[width] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] lg:block",
          desktopOpen ? "w-[232px]" : "w-0"
        )}
      >
        <div
          className={cn(
            "sticky top-0 h-screen overflow-hidden transition-opacity duration-200",
            desktopOpen ? "opacity-100" : "pointer-events-none opacity-0"
          )}
          style={{ viewTransitionName: "app-sidebar" } as React.CSSProperties}
        >
          {/* Remontée à chaque changement de vue (admin ↔ Vue Alison) : ses sections dépliées repartent de la bonne barre. */}
          <Sidebar key={`${menu}:${viewEmail ?? ""}`} onCollapse={() => setDesktopOpen(false)} />
        </div>
      </div>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="animate-fade-in absolute inset-0 bg-slate-950/40 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="animate-drawer-in safe-drawer absolute left-0 top-0 h-full">
            <Sidebar key={`${menu}:${viewEmail ?? ""}`} onNavigate={() => setMobileOpen(false)} />
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <div
          className="app-header-bar sticky top-0 z-40"
          style={{ viewTransitionName: "app-header" } as React.CSSProperties}
        >
          <header
            className={cn("float-header relative mx-auto flex w-full items-center gap-1.5 px-2 py-1.5 sm:gap-2", container)}
            data-scrolled={scrolled ? "true" : "false"}
          >
            <button
              type="button"
              className="pill-btn lg:hidden"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? "Fermer le menu" : "Ouvrir le menu"}
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>

            <button
              type="button"
              className="pill-btn hidden lg:inline-flex"
              onClick={() => setDesktopOpen((v) => !v)}
              aria-label={desktopOpen ? "Fermer le menu" : "Ouvrir le menu"}
              title={desktopOpen ? "Fermer le menu gauche" : "Ouvrir le menu gauche"}
            >
              {desktopOpen ? (
                <PanelLeftClose className="h-4 w-4" />
              ) : (
                <PanelLeftOpen className="h-4 w-4" />
              )}
            </button>

            <div className={cn("min-w-0 flex-1 items-center gap-2 pl-1", isAssociate ? "hidden sm:flex" : "flex")}>
              {page ? (
                <>
                  <span className="eyebrow hidden truncate !text-[var(--pill-muted)] sm:inline">
                    {page.section}
                  </span>
                  <span className="hidden h-3 w-px bg-white/15 sm:block" />
                  <span className="truncate text-[13px] font-medium text-[var(--pill-foreground)]">
                    {page.label}
                  </span>
                </>
              ) : (
                <span className="truncate text-[13px] font-medium text-[var(--pill-foreground)]">
                  MSGate
                </span>
              )}
            </div>

            {/* Alison : NY, Paris et Dubaï en direct, aussi sur iPhone. */}
            {isAssociate ? <TimezoneClocks always /> : (
              <>
                <div className="hidden md:block">
                  <TimezoneClocks />
                </div>

                <EnvBadge className="mx-0.5" />
              </>
            )}

            {/* L'admin : voir le CRM comme Blair (son menu, ses pages), et revenir à sa vue. */}
            {isAdmin &&
              Object.entries(RESTRICTED_ACCOUNTS).map(([email, account]) => (
                <button
                  key={email}
                  type="button"
                  onClick={() => {
                    const on = viewAs !== email;
                    setViewAs(on ? email : null);
                    if (on) router.push(account.home);
                  }}
                  className={cn("pill-btn shrink-0 px-2.5 text-[12px] font-semibold", viewAs === email && "!bg-amber-400 !text-slate-900")}
                  title={viewAs === email ? "Revenir à ma vue admin" : `Voir le CRM comme ${account.label}`}
                >
                  {viewAs === email ? "Ma vue" : `Vue ${account.label}`}
                </button>
              ))}

            <RefreshButton />

            <ThemeToggle />

            <div
              className={cn(
                "ml-0.5 h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-[11px] font-semibold text-[var(--pill-foreground)] ring-1 ring-inset ring-white/10",
                // iPhone d'Alison : la place va aux trois horloges.
                isAssociate ? "hidden sm:flex" : "flex"
              )}
              title={user.email}
            >
              {initials(user.full_name)}
            </div>

            <NavProgress />
          </header>
        </div>

        {viewing ? (
          <div className="mx-3 mt-2 flex flex-wrap items-center gap-2 rounded-2xl bg-amber-400 px-3 py-2 text-[12px] text-slate-900 shadow-sm sm:mx-4">
            <span className="font-bold">Vue {viewing.label}</span>
            <span>Tu vois le menu et les pages de {viewing.label}. Les ventes, profits, Meta Ads, trésorerie, profit calculator, grille fournisseur et Shop & clients lui sont fermés.</span>
            <button
              type="button"
              onClick={() => setViewAs(null)}
              className="ml-auto rounded-full bg-slate-900/10 px-3 py-1 text-[11px] font-semibold hover:bg-slate-900/20"
            >
              Revenir à ma vue
            </button>
          </div>
        ) : null}

        {previewAssociate ? (
          <div className="mx-3 mt-2 flex flex-wrap items-center gap-2 rounded-2xl bg-indigo-600 px-3 py-2 text-[12px] text-white shadow-sm sm:mx-4" data-preview-banner>
            <span className="font-semibold">Vue associé</span>
            <span className="text-indigo-100">Tu vois l&apos;application comme le rôle associé.</span>
            <button
              type="button"
              onClick={() => {
                setPreviewAssociate(false);
                router.push(ASSOCIATE_HOME);
              }}
              className="ml-auto rounded-full bg-white/15 px-3 py-1 text-[11px] font-medium hover:bg-white/25"
            >
              Revenir à la vue admin
            </button>
          </div>
        ) : null}

        <main className="app-main flex-1 pt-5 sm:pt-6">
          <ViewTransition default="page-fade">
            <div key={pathname} className={cn("page-enter mx-auto w-full", container)}>
              {children}
            </div>
          </ViewTransition>
        </main>
      </div>

      <MobileNav onOpenMenu={() => setMobileOpen(true)} />
      {isAssociate ? null : <GenerationWatcher />}
    </div>
  );
}
