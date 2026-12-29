/* eslint-disable @next/next/no-img-element */
import { EditionSlider } from "./edition-slider";
import { fastImage } from "@/lib/ecom-sites/fast-image";
import { lookOf, type LookId } from "@/lib/ecom-sites/looks";
import { money } from "@/lib/ecom-sites/types";
import { editionStyles } from "./edition-styles";

type Item = { handle: string; name: string; price: number; imageUrl?: string | null };
type Props = {
  id: LookId; root: string; brand: string; title?: string; subtitle?: string;
  scenes?: string[]; desktop?: string | null; mobile?: string | null; products: Item[]; demo?: boolean; currency?: string;
};

export function EditionHero({ id, root, brand, title, subtitle, desktop, mobile, scenes, products, demo, currency }: Props) {
  const look = lookOf(id)!;
  const photos = products.filter(p => p.imageUrl);
  const cover = desktop || mobile || photos[0]?.imageUrl;
  const extras = photos.filter(p => p.imageUrl !== cover);
  const shop = root + "/shop";
  const copy = <div className="ed-copy">
    <div className="ed-label">{brand}</div>
    <h1 style={{ fontFamily: look.head.replace(")", ", " + (id === "luxe" || id === "editorial" ? "Georgia" : "system-ui") + ")"), fontWeight: look.headWeight, letterSpacing: look.track, textTransform: look.upper ? "uppercase" : undefined }}>{title || brand}</h1>
    {subtitle && <p>{subtitle}</p>}
    <a className="ed-shop" href={shop} style={{borderRadius:look.btn}}>Shop collection <span aria-hidden>↗</span></a>
  </div>;
  const alternate = (scenes || []).map((url,i)=>({url,key:"lifestyle:"+i})).filter(s=>s.url && s.url!==cover && s.url!==mobile);
  const slides = cover ? [{url:cover,key:desktop?"hero":mobile?"hero-mobile":"product:"+photos[0]?.handle,pack:!desktop&&!mobile},
    ...(alternate.length ? alternate : extras.slice(0,2).map(p=>({url:p.imageUrl!,key:"product:"+p.handle,pack:true})))] : [];
  const photo = !cover && demo ? <div className="ed-main ed-placeholder">Photo · 16∶9 / 3∶4</div> : cover &&
    <EditionSlider key={cover} theme={id} slides={slides} mobile={desktop && mobile || undefined}/>;
  const tile = (index: number) => {
    const item = extras[index];
    return item && <a className={"ed-tile ed-t" + index} aria-label={item.name} href={root + "/product/" + item.handle}>
      <img src={fastImage(item.imageUrl!,800)} alt={item.name} data-image-key={"product:"+item.handle} />
    </a>;
  };
  const rail = (n: number) => products.length > 0 && <div className="ed-rail">
    {products.slice(0,n).map((p,i) => <a key={p.handle} href={root + "/product/" + p.handle}>
      <span aria-hidden>0{i+1}</span><strong>{p.name}</strong><span>{money(p.price, currency)}</span>
    </a>)}
  </div>;
  function contents() {
    if (!photo) return copy;
    switch(id) {
      case "classic": return <>{copy}{photo}{rail(2)}</>;
      case "editorial": return <>{photo}{copy}{rail(1)}</>;
      case "soft": return <>{copy}{photo}{tile(0)}</>;
      case "bold": return <>{photo}{copy}</>;
      case "minimal": return <>{copy}{rail(4)}{photo}</>;
      case "luxe": return <>{tile(0)}{copy}{photo}</>;
      case "modern": return <>{photo}{copy}{tile(0)}{tile(1)}</>;
      case "playful": return <>{copy}{photo}{tile(0)}{tile(1)}</>;
      case "organic": return <>{photo}{copy}</>;
      case "studio": return <>{copy}{photo}{tile(0)}{rail(2)}</>;
      case "future": return <>{copy}{photo}{rail(3)}</>;
      case "neo": return <>{copy}{photo}{tile(0)}{tile(1)}</>;
    }
  }
  return <section className="ed-stage" data-edition={id} inert={demo || undefined}>
    <style>{editionStyles}</style>
    <div className={"ed-grid ed-"+id} data-empty={!photo || undefined}>{contents()}</div>
  </section>;
}
