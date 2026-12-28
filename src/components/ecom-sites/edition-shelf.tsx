"use client";
import {useRef,type ReactNode} from "react";

export function EditionShelf({children}:{children:ReactNode}){
 const ref=useRef<HTMLDivElement>(null);
 function move(delta:number){
   const el=ref.current;
   if(!el)return;
   const card=el.firstElementChild;
   const stride=(card?.getBoundingClientRect().width || 0)+parseFloat(getComputedStyle(el).gap || "0");
   const max=el.scrollWidth-el.clientWidth;
   const left=delta>0 && el.scrollLeft>=max-2 ? 0 : delta<0 && el.scrollLeft<2 ? max : el.scrollLeft+delta*stride;
   el.scrollTo({left,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
 }
 return <div className="ed-shelf">
   <div ref={ref} className="ed-track" role="region" aria-label="Featured products" tabIndex={0}>{children}</div>
   <div className="ed-step">
     <button type="button" onClick={()=>move(-1)} aria-label="Previous products">←</button>
     <button type="button" onClick={()=>move(1)} aria-label="Next products">→</button>
   </div>
 </div>;
}
