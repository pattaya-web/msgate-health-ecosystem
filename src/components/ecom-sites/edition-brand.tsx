import type {Look} from "@/lib/ecom-sites/looks";

// Original single-line marks in a shared 40-unit drawing space.
const signs:Record<string,string>={
 cat:"M6 22 7 6l9 8q4-1 8 0l9-8 1 16a14 12 0 1 1-28 0ZM13 21l2 1m10 0 2-1M18 26h4l-2 2zM3 25l9 1m16 0 9-1",
 dog:"M10 24c4-3 5-9 10-9s6 6 10 9c7 9-1 13-7 10q-3-2-6 0C11 37 3 33 10 24ZM6 13a3 4 0 1 0 1 0Zm9-8a3 4 0 1 0 1 0Zm10 0a3 4 0 1 0 1 0Zm9 8a3 4 0 1 0 1 0Z",
 beauty:"M20 3C11 11 10 24 20 34 30 24 29 11 20 3ZM16 31C4 31 3 13 3 13s6 1 9 5m12 13c12 0 13-18 13-18s-6 1-9 5M8 35h24",
 travel:"M3 20 36 5 24 36l-5-13-16-3Zm16 3L36 5M5 32l7-6m0 9 4-4",
 peptide:"M20 3C17 12 7 18 7 25a13 12 0 0 0 26 0C33 18 23 12 20 3Zm0 14v13m-6-6h12",
 hair:"M6 30C2 4 33-4 34 16c1 12-15 17-17 8-2-8 11-11 10-3M8 34C8 18 14 9 22 9m-9 21q7 12 20 0",
 camp:"M2 32 14 11l5 8L25 6l13 26H2Zm11 0 9-15 8 15m-14-6 6-1 4 2M8 6h2",
 office:"M6 7h27v28H6zM12 7v28m5-20h11m-11 6h8M3 13h5m-5 8h5m-5 8h5",
 mirror:"M20 3a13 15 0 1 0 .1 0ZM20 33v4m-7 0h14M14 18l7-7m-4 13 9-9",
 kitchen:"M6 4v9q4 8 9 0V4m-5 0v31M30 4q-9 6-9 19h9V4v31",
 fitness:"M20 6c-8 8-8 18 0 26 8-8 8-18 0-26ZM12 20 3 15q1 18 17 18 16 0 17-18l-9 5",
 garden:"M6 34Q8 10 34 5q0 26-23 26M6 34l19-20m-8 9v-9m4 5h8",
};
export function EditionBrand({name,niche,look}:{name:string;niche?:string;look:Look}){
 const mark=signs[niche || ""];
 const serif=["editorial","luxe","organic"].includes(look.id);
 return <span className="ed-brand" style={{fontFamily:look.head+",system-ui",fontWeight:look.headWeight,letterSpacing:serif?".025em":look.track}}>
   {mark && <svg viewBox="0 0 40 40" width="36" height="36" aria-hidden="true" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={mark}/></svg>}
   <span>{name}</span>
 </span>;
}
