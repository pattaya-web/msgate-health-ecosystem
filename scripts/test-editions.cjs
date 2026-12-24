// Run from the project root with node scripts/test-editions.cjs. Uses local Chrome and no network.
const root=process.cwd(), r=require("module").createRequire(root+"/package.json");
r('tsx/cjs');global.React=r('react');
const {renderToStaticMarkup:render}=r('react-dom/server'),h=React.createElement;
const {Storefront,HomeView,ShopView,ProductView}=r('./src/components/ecom-sites/storefront.tsx'),{LOOKS}=r('./src/lib/ecom-sites/looks.ts');
const image='data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="1200" height="700"%3E%3Crect width="1200" height="700" fill="tan"/%3E%3C/svg%3E';
const product={id:'1',name:'Linen travel bag',price:35,handle:'bag',imageUrl:image,description:'Linen',category:'Bags',bullets:[],dosage:'',variants:[],benefits:[],images:[]};
const site={id:'demo',slug:'demo',brandName:'Atelier',heroTitle:'Carry less. Explore more.',heroSubtitle:'A collection of everyday essentials.',products:[product,product,product,product],sections:[{id:'p',block:'products'}],currency:'USD',themeId:'mono',supportPhone:'',supportEmail:'',pillars:[],categories:[],testimonials:[],pages:[],address:'',legalName:'',brandColors:undefined};
(async()=>{
const css=await r('@tailwindcss/node').compile('@import "tailwindcss";',{base:root,onDependency(){}});

const {editions,nextEdition}=r('./src/lib/ecom-sites/editions.ts'), {sectionsOf}=r('./src/lib/ecom-sites/sections.ts');
let cases=[],hist=[],orders=new Set();
for(let i=0;i<24;i++){
 const look=nextEdition(hist,'ABC, L.L.C.','classic');if(hist.slice(0,11).some(s=>s.look===look))throw Error('duplicate');
 hist.unshift({look,slug:'example',composition:1,legalName:'abc llc'});
}
for(const {id,theme} of LOOKS){
const [, ,primary,secondary,,composition]=editions[id];
Object.assign(site,{designVersion:2,look:id,themeId:theme,composition,brandColors:{primary,secondary},sections:[]});
const blocks=sectionsOf(site).map(b=>b.block);if(new Set(blocks).size!==7)throw Error('blocks');orders.add(blocks.join());
for(let mode of ['both','long','single','pack','empty','detail','shop','list']){
site.products=Array.from({length:mode==='single'?1:4},(_,i)=>({...product,name:mode==='long'?'Extremelylongname'.repeat(8):'Everyday bag '+i,handle:'bag'+i,imageUrl:mode==='empty'?'':image+'#'+i}));
site.heroTitle=mode==='long'?'ExtraordinaryCollection'.repeat(4):'Ready for the weekend.';
site.heroImageUrl=['pack','empty'].includes(mode)?'':image;site.heroMobileImageUrl=mode==='both'?image:'';
const html=render(h(Storefront,{site},h(mode==='detail'?ProductView:['shop','list'].includes(mode)?ShopView:HomeView,{site,product:site.products[0],view:mode==='list'?'list':'grid'})));
cases.push({id,mode,html});
}}
if(orders.size !== 12) throw Error('Duplicate section order');
const sheet=css.build([...new Set(cases.flatMap(c=>[...c.html.matchAll(/class="([^"]+)"/g)].flatMap(m=>m[1].split(' '))))]);
const browser=await r('playwright').chromium.launch({channel:'chrome',headless:true});
try{
const page=await browser.newPage();let errors=[];

const widths=[320,390,744,768,1024,1440];
for(let width of widths){
await page.setViewportSize({width,height:850});await page.setContent('<style>'+sheet+'</style>');
for(const {id,mode,html} of cases){
const error=await page.evaluate(({html,mode})=>{
document.body.innerHTML=html;
let q=s=>document.querySelector(s),rect=s=>q(s).getBoundingClientRect();
if(q('main').scrollWidth>innerWidth+1 || document.documentElement.scrollWidth>innerWidth+1)return 'overflow';
let logo=rect('header > .wrap > a'),cart=rect('header > .wrap > div'); if(Math.abs(logo.top+logo.bottom-cart.top-cart.bottom)>3 || logo.right>cart.left)return 'header'; if(!q('.ed-grid'))return ['shop','list','detail'].includes(mode)?'':'absent';
if(rect('.ed-shop').height<44 || rect('.ed-shop').right>innerWidth+1)return 'action';
if(mode==='both' && innerWidth<500 && rect('.ed-shop').bottom>835)return 'low';
if(mode!=='empty' && (!q('.ed-main')||rect('.ed-main').width<110||rect('.ed-main').height<140))return 'photo';
if(mode==='both' && [...document.querySelectorAll('.ed-main img')].filter(i=>i.offsetWidth).length!==1)return 'images';
if(q('.ed-tile') && q('.ed-tile').offsetWidth && !q('.ed-tile').offsetHeight)return 'tile';
if(rect('.ed-grid').bottom+1<rect('.ed-shop').bottom)return 'clip';
},{html,mode});if(error)errors.push([id,mode,width,error]);
}}
console.log('checks',widths.length*cases.length,'errors',errors.length,errors.slice(0,12));
if(errors.length)process.exitCode=1;
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
