// Run from the repository root. No network, persistence or generation.
const assert = require("node:assert/strict");
require("tsx/cjs");
const { plan, buildDraft, matching, niches } = require("../src/lib/ecom-sites/portfolio.ts");
const { PRICE_POINTS, snapPrice } = require("../src/lib/ecom-sites/types.ts");

assert.deepEqual(PRICE_POINTS,[2.99,7.99,9.99,14.99,19.99,24.99,29.99,39.99,49.99,59.99,69.99]);
for (let i=0;i<2000;i++) assert(PRICE_POINTS.includes(snapPrice(i/10)));
const slug = name => name.toLowerCase().replace(/[^a-z0-9]+/g,"-");
for (let offset=0;offset<12;offset++) {
  const rows=plan("Demo LLC",[],offset);
  assert.equal(rows.length,12);
  for (const field of ["look","niche","brandName"]) assert.equal(new Set(rows.map(s=>s[field])).size,12);
  const drafts=rows.map(row=>buildDraft({supportEmail:"support@{shop}.com"},row,slug));
  assert(drafts.every(d=>d.status==="draft" && d.products.length===6 && d.portfolioSample));
  assert.equal(new Set(drafts.map(d=>d.supportEmail)).size,12);
  assert.equal(new Set(drafts.flatMap(d=>d.products.map(p=>p.price))).size,11);
  assert.equal(plan("Demo",rows.slice(0,11)).length,1);
  assert.equal(plan("Demo",rows).length,0);
}
const items=["Peptide Serum","Peptide Serum","Peptide Vial","Collagen Capsules","Dog Leash","Catnip Mouse","Catnip Subscription"].map(name=>({name,price:8,imageUrl:"https://example.org/a.jpg"}));
for (const [id,product] of [["peptide","Peptide Serum"],["dog","Dog Leash"],["cat","Catnip Mouse"]]) {
  assert.deepEqual(matching(niches.find(n=>n.id===id),items).map(p=>p.name),[product]);
}
console.log("12 rotations, 12 niches, 12 emails, 11 price points and sample filters OK");
const {companyPrefix}=require("../src/lib/ecom-sites/portfolio.ts");
const {discoverySite}=require("../src/lib/ecom-sites/discovery.ts");
assert.equal(companyPrefix("GAPO ECOM SCALE LLC"),"Gapo");
assert.equal(companyPrefix("AVERTON COMMERCE GROUP LLC"),"Averton");
assert.equal(companyPrefix("SAGE RESEARCH OKH LLC"),"Sage Research OKH");
assert(plan("OAKMONT COMMERCE LLC",[]).every(row=>row.brandName.startsWith("Oakmont ")));
const inventory={slug:"demo",products:[{handle:"old",price:10},{handle:"a",price:20},{handle:"b",price:15}],shopSelection:{groups:[{label:"First",handles:["b","a"]},{label:"Second",handles:["missing","a"]}]}};
const focus=discoverySite(inventory);
assert.deepEqual(focus.products.map(p=>p.handle),["b","a"]);
assert.deepEqual(focus.products.map(p=>p.price),[15,20]);
assert.equal(focus.categories.length,1);
assert.equal(inventory.products.length,3);
assert.equal(inventory.products[1].category,undefined);
console.log("Company prefix and non-destructive selections OK");
