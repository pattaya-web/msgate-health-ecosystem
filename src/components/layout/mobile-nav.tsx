"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, BookOpenText, CalendarClock, Phone, Clapperboard, Film, Handshake, Kanban, ListChecks, Mail, NotebookPen, Megaphone, Menu, Workflow } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth/auth-context";

const items = [
  { href: "/phoenix", label: "Stats", icon: BarChart3 },
  { href: "/ads", label: "Ads", icon: Megaphone },
  { href: "/sav", label: "SAV", icon: Mail },
  { href: "/process", label: "Process", icon: Workflow },
];

/** Le rôle associé (plus utilisé) : ses ventes et le tableau des produits ; le reste passe par « Menu ». */
const associateItems = [
  { href: "/associate", label: "Ventes", icon: Handshake },
  { href: "/pipeline", label: "Pipeline", icon: Kanban },
];

/** L'admin : ses ventes et le Meta Ads Manager ; le reste passe par « Menu ». */
const adminItems = [
  { href: "/associate", label: "Ventes", icon: Handshake },
  { href: "/pipeline", label: "Pipeline", icon: Kanban },
  { href: "/ads", label: "Ads", icon: Megaphone },
  { href: "/journal", label: "Journal", icon: NotebookPen },
];

/** L’assistante (Noah) : ses tâches Instagram et les outils Moosha. */
const assistantItems = [
  { href: "/noah", label: "Tâches", icon: ListChecks },
  { href: "/moosha/studio", label: "Studio", icon: Clapperboard },
  { href: "/moosha/montage", label: "Montage", icon: Film },
];

/** Un closer : son agenda. */
const closerItems = [
  { href: "/closer", label: "Agenda", icon: CalendarClock },
  { href: "/closer/leads", label: "Leads", icon: Phone },
  { href: "/closer/mail", label: "Mail", icon: Mail },
  { href: "/closer/scripts", label: "Scripts", icon: BookOpenText },
  { href: "/journal", label: "Journal", icon: NotebookPen },
];

export function MobileNav({ onOpenMenu }: { onOpenMenu: () => void }) {
  const pathname = usePathname();
  const { isAssociate, isAssistant, isCloser, isAdmin } = useAuth();

  return (
    <nav className="mobile-tabbar fixed z-40 lg:hidden">
      <div className="float-header flex items-stretch px-1 py-1">
        {(isCloser ? closerItems : isAssistant ? assistantItems : isAssociate ? associateItems : isAdmin ? adminItems : items).map((item) => {
          const active =
            item.href === "/process"
              ? pathname === "/process" ||
                pathname.startsWith("/process/") ||
                pathname === "/sop" ||
                pathname.startsWith("/sop/")
              : item.href === "/associate" || item.href === "/closer"
                ? pathname === item.href
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-1 flex-col items-center gap-0.5 rounded-full py-1.5 text-[10px] font-medium transition-colors",
                active
                  ? "bg-white/12 text-[var(--pill-foreground)]"
                  : "text-[var(--pill-muted)]"
              )}
            >
              <Icon className="h-[17px] w-[17px]" />
              {item.label}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={onOpenMenu}
          className="flex flex-1 flex-col items-center gap-0.5 rounded-full py-1.5 text-[10px] font-medium text-[var(--pill-muted)] transition-colors active:text-[var(--pill-foreground)]"
          aria-label="Ouvrir le menu"
        >
          <Menu className="h-[17px] w-[17px]" />
          Menu
        </button>
      </div>
    </nav>
  );
}
