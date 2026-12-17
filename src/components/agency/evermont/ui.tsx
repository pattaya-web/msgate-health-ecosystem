"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, Check, Menu, Phone, X } from "lucide-react";
import { EvLogo, EvServiceIcon } from "@/components/agency/evermont/brand";
import type { EvService } from "@/lib/agency/evermont";

/** Fait apparaître les blocs .ev-reveal / .ev-clip quand ils arrivent à l'écran, y compris ceux ajoutés après le premier rendu. */
export function EvEffects() {
  const pathname = usePathname();
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-in");
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.06 },
    );
    const watched = new WeakSet<Element>();
    const scan = () => {
      document.querySelectorAll<HTMLElement>(".ev-reveal:not(.is-in), .ev-clip:not(.is-in)").forEach((item) => {
        if (watched.has(item)) return;
        watched.add(item);
        observer.observe(item);
      });
    };
    scan();
    const mutations = new MutationObserver(scan);
    mutations.observe(document.body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      mutations.disconnect();
    };
  }, [pathname]);
  return null;
}

export type EvNavLink = { href: string; label: string };

/** L'en-tête : un bandeau rouge en haut, puis une barre blanche pleine largeur qui se resserre au défilement. */
export function EvHeader({ base, links, phone, tel }: { base: string; links: EvNavLink[]; phone: string; tel: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);

  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 30);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const home = base || "/";
  const active = (href: string) => (href === home ? pathname === home : pathname === href || pathname.startsWith(`${href}/`));

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <div className={`ev-grad-bg relative z-10 overflow-hidden text-white transition-[height] duration-500 ${scrolled ? "h-0" : "h-9"}`}>
        <div className="ev-wrap flex h-9 items-center justify-center gap-2 text-[12.5px] font-semibold sm:text-[13px]">
          <span className="relative flex h-2 w-2">
            <span className="ev-live absolute inline-flex h-2 w-2 rounded-full bg-white" />
          </span>
          <span className="truncate">Now booking free growth audits for e-commerce brands</span>
          <Link href={`${base}/book`} className="hidden items-center gap-1 underline underline-offset-2 sm:flex">
            Book yours <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
      <div
        className={`relative z-10 border-b bg-white/90 backdrop-blur-xl transition-all duration-500 ${
          scrolled ? "border-[#f1e4e5] shadow-[0_16px_40px_-28px_rgba(23,9,12,0.45)]" : "border-transparent"
        }`}
      >
        <div className={`ev-wrap flex items-center justify-between gap-4 transition-all duration-500 ${scrolled ? "h-[66px]" : "h-[78px]"}`}>
          <Link href={home} aria-label="Evermont Growth, home" className="shrink-0">
            <EvLogo />
          </Link>
          <nav className="hidden items-center gap-7 lg:flex">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`relative py-2 text-[15px] font-semibold transition-colors after:absolute after:inset-x-0 after:-bottom-0.5 after:h-[2px] after:origin-left after:rounded-full after:bg-[#e11d2e] after:transition-transform after:duration-300 ${
                  active(link.href) ? "text-[#e11d2e] after:scale-x-100" : "text-[#3d3033] after:scale-x-0 hover:text-[#17090c] hover:after:scale-x-100"
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <a href={tel} className="hidden items-center gap-2 text-[14.5px] font-semibold text-[#3d3033] hover:text-[#e11d2e] xl:flex">
              <Phone className="h-4 w-4 text-[#e11d2e]" /> {phone}
            </a>
            <span className="hidden sm:block">
              <Link href={`${base}/book`} className="ev-btn ev-btn-red !px-5 !py-3 !text-[15px]">
                Free growth audit <ArrowUpRight className="ev-arrow h-4 w-4" />
              </Link>
            </span>
            <button
              type="button"
              onClick={() => setOpen(!open)}
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#17090c] text-white lg:hidden"
              aria-label={open ? "Close menu" : "Open menu"}
              aria-expanded={open}
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      <div
        className={`fixed inset-0 top-0 z-0 flex flex-col bg-white pt-[120px] transition-[opacity,transform] duration-500 lg:hidden ${
          open ? "pointer-events-auto translate-x-0 opacity-100" : "pointer-events-none translate-x-6 opacity-0"
        }`}
      >
        <nav className="ev-wrap flex-1 overflow-y-auto">
          {links.map((link, index) => (
            <Link
              key={link.href}
              href={link.href}
              style={{ transitionDelay: open ? `${80 + index * 45}ms` : "0ms" }}
              className={`flex items-baseline justify-between border-b border-[#f1e4e5] py-4 transition-all duration-500 ${open ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"}`}
            >
              <span className={`ev-display text-[34px] font-bold ${active(link.href) ? "text-[#e11d2e]" : "text-[#17090c]"}`}>{link.label}</span>
              <span className="text-[13px] font-semibold text-[#a8999b]">0{index + 1}</span>
            </Link>
          ))}
        </nav>
        <div className="ev-wrap pb-8 pt-5">
          <Link href={`${base}/book`} className="ev-btn ev-btn-red w-full !py-[18px]">
            Book a free growth audit <ArrowUpRight className="ev-arrow h-5 w-5" />
          </Link>
          <a href={tel} className="mt-4 flex items-center justify-center gap-2 text-[15px] font-semibold text-[#3d3033]">
            <Phone className="h-4 w-4 text-[#e11d2e]" /> {phone}
          </a>
        </div>
      </div>
    </header>
  );
}

/** Les services en onglets : la liste à gauche, le détail et la photo à droite. */
export function EvServiceTabs({ services, base }: { services: EvService[]; base: string }) {
  const [current, setCurrent] = useState(0);
  const service = services[current];
  return (
    <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-10">
      <div className="flex min-w-0 gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0" role="tablist">
        {services.map((item, index) => {
          const on = index === current;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setCurrent(index)}
              onMouseEnter={() => setCurrent(index)}
              className={`group flex shrink-0 items-center gap-4 rounded-2xl px-4 py-3.5 text-left transition-all duration-300 lg:px-5 lg:py-5 ${
                on ? "bg-[#17090c] text-white shadow-[0_20px_40px_-24px_rgba(23,9,12,0.8)]" : "bg-[#fff2f2] text-[#17090c] hover:bg-[#ffe6e8] lg:bg-transparent"
              }`}
            >
              <span className={`text-[13px] font-bold ${on ? "text-[#ff6b5e]" : "text-[#a8999b]"}`}>0{index + 1}</span>
              <span className="ev-display text-[17px] font-bold lg:text-[24px]">{item.title}</span>
              <span className={`ml-auto hidden h-10 w-10 items-center justify-center rounded-full transition lg:flex ${on ? "ev-grad-bg text-white" : "text-[#a8999b] group-hover:text-[#e11d2e]"}`}>
                <EvServiceIcon service={item} className="h-[18px] w-[18px]" />
              </span>
            </button>
          );
        })}
      </div>
      <div key={service.id} className="ev-card min-w-0 overflow-hidden" role="tabpanel" style={{ animation: "ev-faq-in 0.5s cubic-bezier(0.2,0.8,0.2,1)" }}>
        <div className="relative aspect-[16/10] overflow-hidden">
          <Image src={`/agency/evermont/${service.image}.webp`} alt="" fill sizes="(min-width: 1024px) 640px, 100vw" className="object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#17090c]/60 via-transparent to-transparent" />
          <span className="absolute bottom-4 left-4 flex items-center gap-2 rounded-full bg-white/95 px-3.5 py-2 text-[13px] font-bold text-[#17090c]">
            <EvServiceIcon service={service} className="h-4 w-4 text-[#e11d2e]" /> {service.title}
          </span>
        </div>
        <div className="p-6 md:p-8">
          <p className="ev-display text-[22px] font-bold leading-tight md:text-[26px]">{service.lead}</p>
          <p className="mt-3 text-[15.5px] leading-relaxed text-[#6d5f62]">{service.body}</p>
          <ul className="mt-5 grid gap-2.5 sm:grid-cols-2">
            {service.includes.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-[14.5px] font-medium">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#e11d2e]" strokeWidth={3} /> {item}
              </li>
            ))}
          </ul>
          <Link href={`${base}/services#${service.id}`} className="mt-6 inline-flex items-center gap-2 text-[15px] font-bold text-[#e11d2e]">
            <span className="ev-link">Learn more about {service.title}</span> <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}

/** Le bandeau cookies : seulement des cookies nécessaires, on informe et on retient le choix. */
export function EvCookieNotice({ href }: { href: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        if (!window.localStorage.getItem("ev-cookies")) setShow(true);
      } catch {
        setShow(true);
      }
    }, 1200);
    return () => window.clearTimeout(timer);
  }, []);
  if (!show) return null;
  const close = (value: string) => {
    try {
      window.localStorage.setItem("ev-cookies", value);
    } catch {}
    setShow(false);
  };
  return (
    <div className="fixed inset-x-3 bottom-3 z-[60] sm:inset-x-auto sm:bottom-5 sm:left-5 sm:max-w-[400px]" role="dialog" aria-label="Cookie notice">
      <div className="ev-card p-5" style={{ animation: "ev-faq-in 0.5s cubic-bezier(0.2,0.8,0.2,1)" }}>
        <p className="text-[14.5px] font-bold">We respect your privacy</p>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#6d5f62]">
          This website only uses cookies that are strictly necessary for it to work. No advertising or tracking cookies.{" "}
          <Link href={href} className="font-semibold text-[#e11d2e] underline underline-offset-2">
            Cookie Policy
          </Link>
        </p>
        <div className="mt-4 flex gap-2">
          <button type="button" onClick={() => close("ok")} className="ev-btn ev-btn-ink !px-4 !py-2.5 !text-[14px]">
            Got it
          </button>
          <button type="button" onClick={() => close("essential")} className="ev-btn ev-btn-line !px-4 !py-2.5 !text-[14px]">
            Essential only
          </button>
        </div>
      </div>
    </div>
  );
}
