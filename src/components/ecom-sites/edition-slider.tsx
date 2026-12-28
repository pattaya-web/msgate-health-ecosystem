"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";
import type { LookId } from "@/lib/ecom-sites/looks";
import { fastImage } from "@/lib/ecom-sites/fast-image";

type Slide = {url:string; key:string; pack?:boolean};
const speed:Record<LookId,number>={
 classic:6400,editorial:8000,soft:7300,bold:5600,minimal:0,luxe:8400,
 modern:6800,playful:6200,organic:7600,studio:0,future:5800,neo:6900,
};

export function EditionSlider({theme,slides,mobile}:{theme:LookId;slides:Slide[];mobile?:string}){
 const ref=useRef<HTMLDivElement>(null);
 const start=useRef<number|null>(null);
 const [index,setIndex]=useState(0);
 const [paused,setPaused]=useState(!speed[theme]);
 const [hover,setHover]=useState(false);
 const [visible,setVisible]=useState(false);
 const [failed,setFailed]=useState<string[]>([]);
 const valid=slides.filter(s=>!failed.includes(s.url));
 const count=valid.length;
 const at=index%Math.max(1,count);
 const slide=valid[at];
 const delay=speed[theme]||7000;
 useEffect(()=>{
   const media=window.matchMedia("(prefers-reduced-motion: reduce)");
   const check=()=>{if(media.matches)setPaused(true);};
   check();media.addEventListener("change",check);
   let inView=false;
   const update=()=>setVisible(inView && !document.hidden);
   const watcher=new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;update();},{threshold:.2});
   if(ref.current)watcher.observe(ref.current);
   document.addEventListener("visibilitychange",update);
   return ()=>{media.removeEventListener("change",check);watcher.disconnect();document.removeEventListener("visibilitychange",update);};
 },[]);
 useEffect(()=>{
   if(count<2 || paused || hover || !visible)return;
   const timer=setTimeout(()=>setIndex(i=>(i+1)%count),delay);
   return ()=>clearTimeout(timer);
 },[count,paused,hover,visible,delay,index]);
 const nextUrl=count>1 ? valid[(at+1)%count].url : "";
 useEffect(()=>{
   if(!visible || !nextUrl || paused)return;
   const prepare=setTimeout(()=>{const img=new Image();img.decoding="async";img.src=fastImage(nextUrl);},900);
   return ()=>clearTimeout(prepare);
 },[visible,nextUrl,paused]);
 const step=(by:number)=>{setPaused(true);setIndex((at+by+count)%count);};
 const mobileSrc=slide?.key==="hero" && mobile && !failed.includes(mobile)?mobile:null;
 const exclude=(url:string)=>setFailed(list=>list.includes(url)?list:[...list,url]);
 return <div ref={ref} className="ed-main" data-packshot={slide?.pack||undefined}
   role="region" aria-label="Collection photography" aria-roledescription="carousel"
   onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)}
   onFocus={e=>{if(e.target.matches(":focus-visible"))setPaused(true);}}
   onKeyDown={e=>{if(e.key==="ArrowLeft")step(-1);if(e.key==="ArrowRight")step(1);}}
   onTouchStart={e=>{start.current=e.touches[0]?.clientX??null;}}
   onTouchEnd={e=>{if(start.current!==null && count>1){const delta=e.changedTouches[0].clientX-start.current;if(Math.abs(delta)>54)step(delta<0?1:-1);} start.current=null;}}>
   {slide && <div key={slide.url} className="ed-frame">
     <img src={fastImage(slide.url)} data-image-key={slide.key} fetchPriority={at===0?"high":"auto"} alt="" onError={()=>exclude(slide.url)}/>
     {mobileSrc && <img src={fastImage(mobileSrc)} data-image-key="hero-mobile" alt="" onError={()=>exclude(mobileSrc)}/>}
   </div>}
   {count>1 && <div className="ed-controls">
     <button type="button" aria-label="Previous photo" onClick={()=>step(-1)}>‹</button>
     <span aria-live={paused?"polite":"off"}>{at+1} / {count}</span>
     <button type="button" aria-label="Next photo" onClick={()=>step(1)}>›</button>
     <button type="button" aria-label={paused?"Play slideshow":"Pause slideshow"} onClick={()=>{setHover(false);setPaused(v=>!v);}}><span aria-hidden>{paused?"▶":"Ⅱ"}</span></button>
   </div>}
 </div>;
}
