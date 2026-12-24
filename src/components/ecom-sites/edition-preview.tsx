"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { LookId } from "@/lib/ecom-sites/looks";
import { editions } from "@/lib/ecom-sites/editions";
import { EditionHero } from "./edition-hero";

type Props = {
  id: LookId; brand: string; primary: string; secondary: string;
  items: { handle:string; name:string; price:number; imageUrl?:string }[];
};

export function EditionPreview({ id, brand, primary, secondary, items }: Props) {
  const [phone, setPhone] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(360);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, []);
  const target = phone ? 390 : 1280;
  return <div className="mt-4 rounded-xl border border-slate-200 p-3 dark:border-white/10">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <strong>Aperçu · {editions[id][0]}</strong>
      <div className="flex gap-1">
        {["Ordinateur","Mobile"].map((label,i) => <button key={label} type="button" aria-pressed={phone === !!i}
          className={"rounded-lg px-3 py-2 text-xs " + (phone === !!i ? "bg-slate-900 text-white dark:bg-white dark:text-black" : "bg-slate-100 text-slate-600")}
          onClick={() => setPhone(!!i)}>{label}</button>)}
      </div>
    </div>
    <div className="max-h-[620px] overflow-auto bg-slate-100" ref={frame}>
      <div style={{width:target,margin:"auto",zoom:Math.min(1,width/target),"--accent":primary,"--wash":secondary,"--ink":"#18181b"} as CSSProperties}>
        <EditionHero demo id={id} root="" brand={brand} title="Explore the collection" products={items} />
      </div>
    </div>
    <p className="mt-2 text-xs leading-relaxed text-slate-500">Simulation avec les produits de référence. Photos à prévoir pour la bannière 16∶9 et sa version mobile 3∶4. Les vignettes utilisent les photos du catalogue.</p>
  </div>;
}
