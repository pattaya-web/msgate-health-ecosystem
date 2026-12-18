"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, Check, Menu, Phone, X } from "lucide-react";
import { SgLogo, SgServiceIcon } from "@/components/agency/sage/brand";
import type { SgService } from "@/lib/agency/sage";

/** Fait apparaître les blocs .sg-reveal / .sg-clip quand ils arrivent à l'écran, y compris ceux ajoutés après le premier rendu. */
export function SgEffects() {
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
      document.querySelectorAll<HTMLElement>(".sg-reveal:not(.is-in), .sg-clip:not(.is-in)").forEach((item) => {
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

export type SgNavLink = { href: string; label: string };

/** L'en-tête : un bandeau rouge en haut, puis une barre blanche pleine largeur qui se resserre au défilement. */
export function SgHeader({ base, links, phone, tel }: { base: string; links: SgNavLink[]; phone: string; tel: string }) {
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
    <header className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 ${scrolled ? "pt-2" : "pt-4"}`}>
      <div className="sg-wrap relative z-10">
        <div
          className={`flex items-center justify-between gap-4 rounded-[22px] bg-white/85 pl-5 pr-3 ring-1 backdrop-blur-xl transition-all duration-500 ${
            scrolled ? "h-[64px] shadow-[0_18px_44px_-26px_rgba(59,15,138,0.45)] ring-[#e2d6ff]" : "h-[74px] ring-[#ebe4f6]"
          }`}
        >
          <Link href={home} aria-label="SageResearch Growth, home" className="shrink-0">
            <SgLogo />
          </Link>
          <nav className="hidden items-center gap-7 lg:flex">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`relative py-2 text-[15px] font-semibold transition-colors after:absolute after:inset-x-0 after:-bottom-0.5 after:h-[2px] after:origin-left after:rounded-full after:bg-[#7c3aed] after:transition-transform after:duration-300 ${
                  active(link.href) ? "text-[#7c3aed] after:scale-x-100" : "text-[#372f45] after:scale-x-0 hover:text-[#130b22] hover:after:scale-x-100"
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <a href={tel} className="hidden items-center gap-2 text-[14.5px] font-semibold text-[#372f45] hover:text-[#7c3aed] xl:flex">
              <Phone className="h-4 w-4 text-[#7c3aed]" /> {phone}
            </a>
            <span className="hidden sm:block">
              <Link href={`${base}/book`} className="sg-btn sg-btn-main !px-5 !py-3 !text-[15px]">
                Free strategy call <ArrowUpRight className="sg-arrow h-4 w-4" />
              </Link>
            </span>
            <button
              type="button"
              onClick={() => setOpen(!open)}
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#130b22] text-white lg:hidden"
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
        <nav className="sg-wrap flex-1 overflow-y-auto">
          {links.map((link, index) => (
            <Link
              key={link.href}
              href={link.href}
              style={{ transitionDelay: open ? `${80 + index * 45}ms` : "0ms" }}
              className={`flex items-baseline justify-between border-b border-[#ebe4f6] py-4 transition-all duration-500 ${open ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"}`}
            >
              <span className={`sg-display text-[34px] font-bold ${active(link.href) ? "text-[#7c3aed]" : "text-[#130b22]"}`}>{link.label}</span>
              <span className="text-[13px] font-semibold text-[#a39bb2]">0{index + 1}</span>
            </Link>
          ))}
        </nav>
        <div className="sg-wrap pb-8 pt-5">
          <Link href={`${base}/book`} className="sg-btn sg-btn-main w-full !py-[18px]">
            Book a free strategy call <ArrowUpRight className="sg-arrow h-5 w-5" />
          </Link>
          <a href={tel} className="mt-4 flex items-center justify-center gap-2 text-[15px] font-semibold text-[#372f45]">
            <Phone className="h-4 w-4 text-[#7c3aed]" /> {phone}
          </a>
        </div>
      </div>
    </header>
  );
}

/** Les services en onglets : la liste à gauche, le détail et la photo à droite. */
export function SgServiceTabs({ services, base }: { services: SgService[]; base: string }) {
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
                on ? "bg-[#130b22] text-white shadow-[0_20px_40px_-24px_rgba(23,9,12,0.8)]" : "bg-[#f4efff] text-[#130b22] hover:bg-[#ffe6e8] lg:bg-transparent"
              }`}
            >
              <span className={`text-[13px] font-bold ${on ? "text-[#c084fc]" : "text-[#a39bb2]"}`}>0{index + 1}</span>
              <span className="sg-display text-[17px] font-bold lg:text-[24px]">{item.title}</span>
              <span className={`ml-auto hidden h-10 w-10 items-center justify-center rounded-full transition lg:flex ${on ? "sg-grad-bg text-white" : "text-[#a39bb2] group-hover:text-[#7c3aed]"}`}>
                <SgServiceIcon service={item} className="h-[18px] w-[18px]" />
              </span>
            </button>
          );
        })}
      </div>
      <div key={service.id} className="sg-card min-w-0 overflow-hidden" role="tabpanel" style={{ animation: "sg-faq-in 0.5s cubic-bezier(0.2,0.8,0.2,1)" }}>
        <div className="relative aspect-[16/10] overflow-hidden">
          <Image src={`/agency/sage/${service.image}.webp`} alt="" fill sizes="(min-width: 1024px) 640px, 100vw" className="object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#130b22]/60 via-transparent to-transparent" />
          <span className="absolute bottom-4 left-4 flex items-center gap-2 rounded-full bg-white/95 px-3.5 py-2 text-[13px] font-bold text-[#130b22]">
            <SgServiceIcon service={service} className="h-4 w-4 text-[#7c3aed]" /> {service.title}
          </span>
        </div>
        <div className="p-6 md:p-8">
          <p className="sg-display text-[22px] font-bold leading-tight md:text-[26px]">{service.lead}</p>
          <p className="mt-3 text-[15.5px] leading-relaxed text-[#625a72]">{service.body}</p>
          <ul className="mt-5 grid gap-2.5 sm:grid-cols-2">
            {service.includes.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-[14.5px] font-medium">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#7c3aed]" strokeWidth={3} /> {item}
              </li>
            ))}
          </ul>
          <Link href={`${base}/services#${service.id}`} className="mt-6 inline-flex items-center gap-2 text-[15px] font-bold text-[#7c3aed]">
            <span className="sg-link">Learn more about {service.title}</span> <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}

/** Le bandeau cookies : seulement des cookies nécessaires, on informe et on retient le choix. */
export function SgCookieNotice({ href }: { href: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        if (!window.localStorage.getItem("sg-cookies")) setShow(true);
      } catch {
        setShow(true);
      }
    }, 1200);
    return () => window.clearTimeout(timer);
  }, []);
  if (!show) return null;
  const close = (value: string) => {
    try {
      window.localStorage.setItem("sg-cookies", value);
    } catch {}
    setShow(false);
  };
  return (
    <div className="fixed inset-x-3 bottom-3 z-[60] sm:inset-x-auto sm:bottom-5 sm:left-5 sm:max-w-[400px]" role="dialog" aria-label="Cookie notice">
      <div className="sg-card p-5" style={{ animation: "sg-faq-in 0.5s cubic-bezier(0.2,0.8,0.2,1)" }}>
        <p className="text-[14.5px] font-bold">We respect your privacy</p>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#625a72]">
          This website only uses cookies that are strictly necessary for it to work. No advertising or tracking cookies.{" "}
          <Link href={href} className="font-semibold text-[#7c3aed] underline underline-offset-2">
            Cookie Policy
          </Link>
        </p>
        <div className="mt-4 flex gap-2">
          <button type="button" onClick={() => close("ok")} className="sg-btn sg-btn-ink !px-4 !py-2.5 !text-[14px]">
            Got it
          </button>
          <button type="button" onClick={() => close("essential")} className="sg-btn sg-btn-line !px-4 !py-2.5 !text-[14px]">
            Essential only
          </button>
        </div>
      </div>
    </div>
  );
}
