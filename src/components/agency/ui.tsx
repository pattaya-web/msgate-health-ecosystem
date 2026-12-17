"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { Logo } from "@/components/agency/logo";

/** Le point orange qui suit la souris, et son anneau qui grossit sur les liens. */
export function Cursor() {
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia("(hover: none), (pointer: coarse)").matches) return;
    let x = -100;
    let y = -100;
    let rx = -100;
    let ry = -100;
    let frame = 0;
    const move = (event: PointerEvent) => {
      x = event.clientX;
      y = event.clientY;
      if (dot.current) dot.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      const target = event.target as HTMLElement | null;
      ring.current?.classList.toggle("is-hover", Boolean(target?.closest("a, button, summary, label, input, textarea, select, [data-cursor]")));
    };
    const loop = () => {
      rx += (x - rx) * 0.16;
      ry += (y - ry) * 0.16;
      if (ring.current) ring.current.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      frame = requestAnimationFrame(loop);
    };
    const down = () => ring.current?.classList.add("is-down");
    const up = () => ring.current?.classList.remove("is-down");
    const leave = () => {
      x = -100;
      y = -100;
      if (dot.current) dot.current.style.transform = "translate3d(-100px, -100px, 0)";
    };
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointerup", up);
    document.documentElement.addEventListener("pointerleave", leave);
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, []);

  return (
    <>
      <div ref={ring} className="ag-cursor-ring" aria-hidden />
      <div ref={dot} className="ag-cursor-dot" aria-hidden />
    </>
  );
}

/** Fait apparaître chaque bloc .ag-reveal quand il entre à l'écran ; suit aussi la souris sur les cartes sombres. */
export function Effects() {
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
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    // Les pages arrivent en flux : on surveille aussi les blocs ajoutés après le premier rendu.
    const watched = new WeakSet<Element>();
    const scan = () => {
      document.querySelectorAll<HTMLElement>(".ag-reveal:not(.is-in)").forEach((item) => {
        if (watched.has(item)) return;
        watched.add(item);
        observer.observe(item);
      });
    };
    scan();
    const mutations = new MutationObserver(scan);
    mutations.observe(document.body, { childList: true, subtree: true });
    const glow = (event: PointerEvent) => {
      const card = (event.target as HTMLElement | null)?.closest<HTMLElement>(".ag-card-dark");
      if (!card) return;
      const box = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${event.clientX - box.left}px`);
      card.style.setProperty("--my", `${event.clientY - box.top}px`);
    };
    window.addEventListener("pointermove", glow, { passive: true });
    return () => {
      observer.disconnect();
      mutations.disconnect();
      window.removeEventListener("pointermove", glow);
    };
  }, [pathname]);
  return null;
}

export type NavLink = { href: string; label: string };

export function Header({ base, links, brand, suffix }: { base: string; links: NavLink[]; brand: string; suffix: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);

  // Le menu mobile se referme quand on change de page.
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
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
    <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 md:px-5 md:pt-4">
      <div
        className={`mx-auto flex h-[64px] max-w-[1240px] items-center justify-between rounded-full px-4 transition-all duration-500 md:px-6 ${
          scrolled || open ? "bg-white/85 shadow-[0_10px_40px_-20px_rgba(10,22,51,0.35)] ring-1 ring-[#ebe7e2] backdrop-blur-xl" : "bg-transparent"
        }`}
      >
        <Link href={home} aria-label={`${brand} ${suffix}`} className="shrink-0">
          <Logo brand={brand} suffix={suffix} />
        </Link>
        <nav className="hidden items-center gap-1 lg:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`rounded-full px-4 py-2 text-[15px] font-medium transition-colors ${active(link.href) ? "bg-[#fff3ea] text-[#ff5b1f]" : "text-[#3a4252] hover:text-[#0b1220]"}`}
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <span className="hidden sm:block">
            <Link href={`${base}/book`} className="ag-btn ag-btn-primary !px-5 !py-3 !text-[15px]">
              Book a call <ArrowUpRight className="ag-arrow h-4 w-4" />
            </Link>
          </span>
          <button
            type="button"
            onClick={() => setOpen(!open)}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-[#0a1633] text-white lg:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <div
        className={`fixed inset-x-3 top-[84px] origin-top rounded-[28px] bg-white p-3 shadow-[0_30px_80px_-30px_rgba(10,22,51,0.45)] ring-1 ring-[#ebe7e2] transition-all duration-500 lg:hidden ${
          open ? "pointer-events-auto scale-100 opacity-100" : "pointer-events-none scale-95 opacity-0"
        }`}
      >
        {links.map((link, index) => (
          <Link
            key={link.href}
            href={link.href}
            style={{ transitionDelay: open ? `${index * 40}ms` : "0ms" }}
            className={`flex items-center justify-between rounded-2xl px-4 py-4 text-[20px] font-semibold tracking-tight transition-all duration-500 ${
              open ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0"
            } ${active(link.href) ? "bg-[#fff3ea] text-[#ff5b1f]" : "text-[#0b1220]"}`}
          >
            {link.label}
            <ArrowUpRight className="h-5 w-5 opacity-40" />
          </Link>
        ))}
        <Link href={`${base}/book`} className="ag-btn ag-btn-primary mt-2 w-full">
          Book a strategy call <ArrowUpRight className="ag-arrow h-4 w-4" />
        </Link>
      </div>
    </header>
  );
}
