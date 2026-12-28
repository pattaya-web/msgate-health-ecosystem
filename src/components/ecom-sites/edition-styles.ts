export const editionStyles = `
.ed-stage { container: edition / inline-size; color:var(--ink); background:white; overflow:clip; }
.ed-grid { --gap:clamp(12px,1.6cqw,32px); --pad:clamp(20px,4.5cqw,88px); display:grid; margin:auto; max-width:1920px; background:var(--wash); isolation:isolate; position:relative; grid-template-areas:"text" "image" "links"; grid-template-columns:minmax(0,1fr); }
.ed-grid * { min-width:0; box-sizing:border-box; }
.ed-grid a { text-decoration:none; color:inherit; }
.ed-grid a:focus-visible { outline:3px solid currentColor; outline-offset:-4px; }
.ed-copy { grid-area:text; align-self:center; padding:var(--pad); overflow-wrap:anywhere; z-index:2; }
.ed-label { font:700 11px/1.4 system-ui; letter-spacing:.19em; text-transform:uppercase; }
.ed-grid .ed-copy h1 { font-size:clamp(32px,4.65cqw,94px); line-height:1.04; margin:.32em 0 0; text-wrap:balance; color:inherit; }
.ed-copy p { margin:1.1em 0 0; font-size:clamp(15px,1.24cqw,21px); line-height:1.55; max-width:49ch; text-wrap:pretty; }
.ed-grid .ed-shop { display:inline-flex; justify-content:center; align-items:center; min-height:48px; gap:26px; padding:12px 23px; margin-top:clamp(20px,2cqw,36px); font:650 15px/1.4 system-ui; color:white; background:var(--accent); }
.ed-main,.ed-tile { display:block; position:relative; overflow:hidden; background:color-mix(in srgb,var(--wash),white 42%); }
.ed-main { grid-area:image; min-height:clamp(340px,42cqw,810px); }
.ed-placeholder {display:grid;place-items:center;background:linear-gradient(135deg,var(--wash),white);color:var(--ink);font:600 16px system-ui}
.ed-t0 {grid-area:first} .ed-t1 {grid-area:second}
.ed-grid img {position:absolute;inset:0;width:100%;height:100%;object-fit:cover;}
.ed-main[data-packshot] img,.ed-tile img {object-fit:contain;}
.ed-rail {grid-area:links; display:flex; background:white; color:var(--ink); padding:0 var(--pad); gap:var(--gap);}
.ed-rail a {display:flex;flex:1;align-items:center;gap:14px;min-height:68px;font-size:14px;border-block:1px solid #0002;padding:12px 0;}
.ed-rail a:hover strong {text-decoration:underline;text-underline-offset:4px}
.ed-rail a span:first-child {font:12px monospace; opacity:.75}
.ed-rail strong {flex:1;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-weight:550;}
.ed-rail span:last-child {font-variant-numeric:tabular-nums;white-space:nowrap;}
.ed-soft,.ed-luxe,.ed-playful,.ed-neo {text-align:center}
:is(.ed-soft,.ed-luxe,.ed-playful,.ed-neo) p {margin-inline:auto}
.ed-soft .ed-main {border-radius:50% 50% 0 0 / 45% 45% 0 0;}
.ed-bold { background:#151515; color:white; }
.ed-bold .ed-label {border-left:4px solid var(--accent);padding-left:12px}
.ed-bold .ed-copy h1 {font-size:clamp(44px,6.8cqw,130px);line-height:1}
.ed-minimal,.ed-luxe,.ed-editorial,.ed-studio {background:white;}
.ed-minimal .ed-rail {flex-direction:column;gap:0;padding-bottom:var(--pad)}
.ed-minimal .ed-rail a {min-height:54px;border-bottom:none}
.ed-luxe .ed-label {letter-spacing:.3em}
.ed-modern,.ed-neo {gap:var(--gap);padding:var(--gap);background:white}
.ed-modern > :not(.ed-rail),.ed-neo :is(.ed-tile,.ed-main) {border-radius:clamp(14px,1.7cqw,34px)}
.ed-modern .ed-copy {background:var(--wash);align-self:stretch;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;}
.ed-playful .ed-main {border:6px solid white;border-radius:36px;transform:rotate(2deg);}
.ed-playful .ed-tile {border:5px solid white;border-radius:50%;aspect-ratio:1}
.ed-organic .ed-copy {background:var(--wash);border-radius:0 44px 0 0}
.ed-studio {gap:12px;padding:var(--gap)}
.ed-studio .ed-rail {padding:0;}
.ed-future {background:radial-gradient(ellipse at 70% 40%,#343455,#10101a 64%);color:white}
.ed-future .ed-rail {background:#ffffff0c;color:white}
.ed-future .ed-rail a {border-color:#ffffff33}
.ed-future .ed-main {border-radius:22px;border:1px solid #ffffff55}
.ed-neo .ed-copy {padding-block:2cqw;}
@container edition (min-width:760px) {
 .ed-main img + img {display:none}
 .ed-classic {grid-template:"text image" 1fr "links links" auto / 44% 56%}
 .ed-editorial {grid-template:"image text" 1fr "links text" auto / 54% 46%;padding:var(--gap)}
 .ed-editorial .ed-rail {padding:0}
 .ed-editorial .ed-copy {border-left:1px solid #0002;margin-left:var(--gap)}
 .ed-soft {grid-template:"text image" / 48% 52%;padding:var(--pad) var(--pad) 0}
 .ed-soft .ed-tile {grid-area:image;align-self:end;justify-self:start;width:32%;aspect-ratio:1;border:5px solid white;transform:translate(-26%,-12%);border-radius:22px}
 .ed-bold {grid-template:"image" / 100%}
 .ed-bold .ed-main {min-height:clamp(510px,48cqw,850px);background:#141414}
 .ed-bold .ed-main::after {content:"";position:absolute;inset:0;background:linear-gradient(90deg,#000d,#0009 48%,#0000 92%)}
 .ed-bold .ed-copy {grid-area:image;align-self:end;max-width:62%}
 .ed-minimal {grid-template:"text image" 1fr "links image" auto / 43% 57%;}
 .ed-minimal .ed-copy {padding-bottom:2cqw;}
 .ed-luxe {grid-template:"text image" / 46% 54%;padding:var(--gap)}
 .ed-luxe:has(.ed-tile) {grid-template:"first text image" / 27% 43% 30%}
 .ed-luxe .ed-tile {margin-block:5cqw;}
 .ed-luxe .ed-copy h1 {font-size:clamp(36px,4cqw,80px)}
 .ed-modern {grid-template:"image text text" 1fr "image first second" auto / 1.25fr .5fr .5fr}
 .ed-modern .ed-tile {min-height:16cqw;}
 .ed-modern:not(:has(.ed-t1)) .ed-t0 {grid-column:2/4}
 .ed-modern:not(:has(.ed-tile)) {grid-template:"image text" / 1fr 1fr}
 .ed-playful {grid-template:"text image" / 48% 52%;padding:5cqw}
 .ed-playful .ed-tile {grid-area:image;width:32%;align-self:end;transform:translate(-23%,15%)}
 .ed-playful .ed-t1 {align-self:start;justify-self:end;transform:translate(20%,-18%);width:25%}
 .ed-organic {grid-template:"image" / 100%;margin:var(--gap) auto;width:96%;background:white}
 .ed-organic .ed-main img,.ed-bold .ed-main img {object-position:70% center}
 .ed-organic .ed-main {margin-bottom:4cqw;border-radius:24px}
 .ed-organic .ed-copy {grid-area:image;align-self:end;width:42%;margin-top:10cqw;padding:3.4cqw}
 .ed-studio {grid-template:"text text" auto "image image" auto "links links" auto / 2fr 1fr}
 .ed-studio:has(.ed-tile) {grid-template-areas:"text text" "image first" "links links"}
 .ed-studio .ed-copy {display:grid;grid-template-columns:1.6fr 1fr;align-items:center;gap:12px var(--pad);padding:2cqw}
 .ed-studio h1 {grid-column:1;grid-row:2}
 .ed-studio .ed-shop {grid-column:2;justify-self:start;margin:0}
 .ed-studio p {grid-area:1/2;margin:0}
 .ed-studio .ed-main {min-height:32cqw}
 .ed-future {grid-template:"text image" auto "links links" auto / 47% 53%}
 .ed-future .ed-main {margin:3cqw 3cqw 3cqw 0;min-height:36cqw}
 .ed-neo {grid-template:"text text text" auto "image first second" auto / 2fr 1fr 1fr}
 .ed-neo .ed-main {min-height:31cqw;}
 .ed-neo:not(:has(.ed-t1)) .ed-main {grid-column:1/3}
 .ed-neo:not(:has(.ed-t1)) .ed-t0 {grid-column:3}
 .ed-neo:not(:has(.ed-tile)) .ed-main {grid-column:1/-1}
}
@container edition (max-width:759.99px) {
 .ed-rail {flex-direction:column;gap:0}
 .ed-rail a {min-height:48px;border-bottom:none}
 .ed-main img:has(+img) {display:none}
 .ed-main {min-height:clamp(250px,90cqw,510px)}
 .ed-grid .ed-copy h1 {font-size:clamp(32px,9cqw,52px)}
 .ed-bold .ed-copy h1 {font-size:clamp(36px,10cqw,60px)}
 .ed-copy {padding:clamp(22px,7cqw,46px)}
 .ed-tile {display:none}
 .ed-editorial,.ed-organic {grid-template-areas:"image" "text" "links"}
 .ed-editorial .ed-main,.ed-organic .ed-main {min-height:72cqw}
 .ed-organic .ed-main img {object-position:50% 72%}
 .ed-organic .ed-copy {margin-top:-40px;margin-right:5cqw}
 .ed-soft .ed-main,.ed-playful .ed-main,.ed-future .ed-main {margin:0 6cqw 6cqw}
 .ed-soft .ed-t0,.ed-playful .ed-t0 {display:block;grid-area:image;width:30%;align-self:end;justify-self:end;aspect-ratio:1;margin:0 3cqw 3cqw 0;border-radius:50%;border:4px solid white}
 .ed-luxe:has(.ed-tile),.ed-studio:has(.ed-tile),.ed-neo:has(.ed-tile),.ed-modern:has(.ed-tile) {grid-template:"text text" auto "image first" auto "links links" auto / 1.6fr 1fr;gap:10px}
 :is(.ed-luxe,.ed-studio,.ed-neo,.ed-modern) .ed-t0 {display:block}
 :is(.ed-luxe,.ed-studio,.ed-neo,.ed-modern) .ed-main {min-height:66cqw}
 .ed-minimal .ed-main {min-height:52cqw}
 .ed-neo .ed-copy {padding-block:24px}
}
.ed-grid[data-empty] {display:block;text-align:center;}
.ed-grid[data-empty] .ed-copy {display:block;max-width:900px;width:100%;margin:auto}
.ed-grid[data-empty] p {margin-inline:auto}
@media(prefers-reduced-motion:no-preference){
 @keyframes ed-rise {from{opacity:0;transform:translateY(14px)}}
 @keyframes ed-open {from{clip-path:inset(0 100% 0 0)}}
 @keyframes ed-zoom {from{transform:scale(1.055)}}
 .ed-copy {animation:ed-rise .52s ease-out}
 :is(.ed-editorial,.ed-studio,.ed-minimal,.ed-neo) .ed-main {animation:ed-open .65s ease-out}
 :is(.ed-bold,.ed-organic,.ed-luxe,.ed-future) .ed-main img {animation:ed-zoom 1s ease-out}
 .ed-tile img,.ed-shop span {transition:transform .35s ease}
 .ed-tile:hover img {transform:scale(1.05)}
 .ed-shop:hover span {transform:translate(3px,-3px)}
}
.ed-frame{position:absolute;inset:0;}
.ed-grid .ed-controls,.ed-step{display:flex;align-items:center;justify-content:center;gap:2px;}
.ed-grid .ed-controls{position:absolute;z-index:1;bottom:15px;left:50%;transform:translateX(-50%);white-space:nowrap;line-height:1;background:#101315db;backdrop-filter:blur(8px);border-radius:28px;color:white;font:600 12px/1 system-ui;font-variant-numeric:tabular-nums;}
.ed-grid .ed-controls button,.ed-step button{display:inline-grid;place-items:center;cursor:pointer;min-width:44px;min-height:44px;background:transparent;border:0;border-radius:50%;font:400 25px/1 system-ui;color:inherit;padding:0;}
.ed-controls button span{font-size:13px}
.ed-controls button:hover{background:#ffffff29}
.ed-grid .ed-controls button:focus-visible,.ed-step button:focus-visible{outline:2px solid currentColor;outline-offset:-4px}
.ed-step{gap:10px;margin-top:12px}
.ed-step button{border:1px solid var(--line);font-size:19px}
.ed-step button:hover{background:var(--wash)}
.ed-track{display:flex;gap:18px;scroll-snap-type:x mandatory;overscroll-behavior-inline:contain;overflow:auto;padding:22px 2px 14px;scrollbar-width:thin;scrollbar-color:var(--accent) transparent}
.ed-track>.card{flex:0 0 calc((100% - 54px)/4);scroll-snap-align:start}
.ed-soft .ed-controls,.ed-playful .ed-controls{left:58%}
.ed-playful .ed-controls{transform:translateX(-50%) rotate(-2deg)}
.ed-bold .ed-controls,.ed-organic .ed-controls{left:auto;right:16px;transform:none}
.ed-organic .ed-controls{top:12px;bottom:auto}
.ed-bold .ed-main::after{pointer-events:none}
.ed-luxe .ed-controls,.ed-editorial .ed-controls,.ed-studio .ed-controls{border-radius:3px}
.ed-future .ed-controls{border:1px solid #fff6;box-shadow:0 3px 20px #0003}
@media(min-width:950px){
 .shopfront [data-featured="editorial"],.shopfront [data-featured="studio"]{grid-template-columns:repeat(4,minmax(0,1fr));align-items:start}
 .shopfront [data-featured="editorial"]>.card:nth-child(even){margin-top:42px}
 .shopfront [data-featured="soft"]>.card>div:first-child{border-radius:50% 50% 12px 12px / 36% 36% 12px 12px}
 .shopfront [data-featured="studio"]>.card:nth-child(odd){margin-top:3vw}
 [data-photo-pair="luxe"] img:first-child,[data-photo-pair="soft"] img:first-child{border-radius:50% 50% 0 0/36% 36% 0 0}
 [data-photo-pair="organic"] img:last-child,[data-photo-pair="editorial"] img:last-child{align-self:center;max-height:76%}
 [data-photo-pair="studio"] img:last-child,[data-photo-pair="modern"] img:last-child{order:-1}
}
@media(max-width:949px){.ed-track>.card{flex-basis:42%}}
@media(max-width:500px){.ed-track>.card{flex-basis:72%}}
@container edition (max-width:759.99px){
 .ed-playful .ed-controls,.ed-soft .ed-controls{left:12px;transform:none}
 .ed-playful .ed-controls{transform:rotate(-2deg)}
 .ed-luxe .ed-controls,.ed-studio .ed-controls,.ed-neo .ed-controls,.ed-modern .ed-controls{bottom:6px;gap:0}
}
@container edition (max-width:405px){
 .ed-grid .ed-controls>span{display:none}
}
@media(prefers-reduced-motion:no-preference){
 @keyframes ed-cross{from{opacity:.15}}
 @keyframes ed-pan{from{transform:translateX(10%);opacity:.2}}
 @keyframes ed-curtain{from{clip-path:inset(0 50%)}}
 @keyframes ed-lift{from{transform:translateY(12%);opacity:0}}
 @keyframes ed-iris{from{clip-path:circle(18%)}to{clip-path:circle(75%)}}
 @keyframes ed-enter{from{opacity:.2;transform:scale(.94) rotate(-2deg)}}
 @keyframes ed-line{from{clip-path:inset(92% 0 0)}}
 @keyframes ed-film{from{transform:scale(1.09)}}
 @keyframes ed-skew{from{clip-path:polygon(0 0,15% 0,0 100%,0 100%)}to{clip-path:polygon(0 0,100% 0,100% 100%,0 100%)}}
 @keyframes ed-dream{from{opacity:.2;filter:blur(6px)}}
 .ed-classic .ed-frame{animation:ed-pan .7s ease-out}
 .ed-editorial .ed-frame{animation:ed-line .85s cubic-bezier(.15,.7,.25,1)}
 .ed-soft .ed-frame{animation:ed-dream .9s ease-out}
 .ed-bold .ed-frame{animation:ed-skew .65s ease-out}
 .ed-minimal .ed-frame{animation:ed-cross .42s}
 .ed-luxe .ed-frame{animation:ed-curtain 1s ease-in-out}
 .ed-modern .ed-frame{animation:ed-lift .6s ease-out}
 .ed-playful .ed-frame{animation:ed-iris .65s ease-out}
 .ed-organic .ed-frame{animation:ed-cross 1s,ed-film 6s ease-out}
 .ed-studio .ed-frame{animation:ed-open .7s}
 .ed-future .ed-frame{animation:ed-zoom 1.4s,ed-cross .35s}
 .ed-neo .ed-frame{animation:ed-enter .56s ease-out}
 .ed-grid .ed-main .ed-frame img{animation:none}
 .ed-grid .ed-tile{animation:ed-rise .8s .15s backwards}
 .ed-grid .ed-t1{animation-delay:.3s}
 .ed-grid .ed-shop{animation:ed-cross .55s .2s backwards}
 @supports(animation-timeline:view()){
   [data-photo-pair] img{animation:ed-cross both;animation-timeline:view();animation-range:entry 0% entry 75%}
   [data-photo-pair="studio"] img,[data-photo-pair="bold"] img{animation-name:ed-line}
   [data-photo-pair="luxe"] img,[data-photo-pair="organic"] img{animation-name:ed-curtain}
   [data-featured]>.card{animation:ed-rise both;animation-timeline:view();animation-range:entry 0% entry 45%}
 }
}
`;
