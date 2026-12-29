import type { EcomSite, EcomProduct } from "./types";

type Profile = {
  group: string; layout: "shelf" | "story" | "collection"; title: string; sub: string; tip: string;
  original: string; subtitle: string; tag: string;
};

// Les textes personnalisés dans le CRM gardent la priorité.
function key(value: string) {
  let hash = 2166136261;
  for (const c of value || "") hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
  return (hash >>> 0).toString(36);
}

const profiles: Record<string, Profile> = {
  "1y39du2": {"group":"craft","layout":"story","title":"Make your own wearable art","sub":"Pick a design to color on a hoodie, a tee or a pair of pajamas.","tip":"Before you start, check which markers are included and how to set the color before washing.","original":"1jcujd4","subtitle":"1n5atzt","tag":"l718a"},
  "1m1qtmb": {"group":"pets","layout":"collection","title":"From the first walk to the last nap","sub":"Explore toys, feeding stations and places to curl up for cats and dogs.","tip":"For beds, measure your pet stretched out. For a walking harness, compare chest measurements with the size chart.","original":"490cny","subtitle":"uguvre","tag":"16i8e53"},
  "q5133e": {"group":"","layout":"shelf","title":"The weekend project shelf","sub":"Find a brush for the car, a tool for the kitchen or a light for the yard.","tip":"Check the dimensions of the space you are working in and the surfaces the tool is designed for.","original":"1llrezv","subtitle":"84n92h","tag":"8p1l1b"},
  "ghr4ri": {"group":"","layout":"story","title":"Build a coffee bar that fits","sub":"Start with the way you brew, then find a grinder, frother and mug to match.","tip":"Compare the capacity of your coffee maker with your usual serving size. Leave extra room in the mug for foam.","original":"xkhutf","subtitle":"yi67gb","tag":"1y7t7l1"},
  "lr9xs8": {"group":"bags","layout":"shelf","title":"What are you carrying today?","sub":"Choose a small sling for essentials or a larger bag for the full day.","tip":"Measure the longest item you carry, including its case. Compare it with the internal compartment dimensions.","original":"1fofi4z","subtitle":"xm3x46","tag":"xjdmjj"},
  "1f0rl79": {"group":"storage","layout":"collection","title":"Give every drawer a purpose","sub":"Browse trays, turntables and racks by the space you want to organize.","tip":"Measure the inside of the drawer at its narrowest point. Check the clearance above the tray before filling it.","original":"611l1l","subtitle":"b1eq3d","tag":"8ix8k9"},
  "hj0un1": {"group":"","layout":"story","title":"Ready for muddy paws and cold walks","sub":"From a coat for the morning walk to a brush for the way home.","tip":"For clothing, measure chest girth and back length. Use the measurements listed for each style.","original":"1f899lg","subtitle":"ak9dsb","tag":"1erk1bz"},
  "vilaps": {"group":"","layout":"shelf","title":"The playroom meets the pet corner","sub":"Shop family activities, pet toys and supplies for cleaning up afterward.","tip":"Check who the item is intended for and what comes in the box. Keep pet toys separate from children’s playthings.","original":"1oq1i5j","subtitle":"pf4tk0","tag":"1mq115o"},
  "1snd6vx": {"group":"","layout":"collection","title":"Little upgrades for busy rooms","sub":"Browse everyday tools for the kitchen, the bathroom and the commute.","tip":"Check dimensions and power requirements before choosing a spot for a new device.","original":"16bl9ge","subtitle":"1rc9wuf","tag":"1izdt0h"},
  "23w21u": {"group":"","layout":"shelf","title":"A dog’s day out","sub":"Pack for walks, playtime and the trip back home.","tip":"Match the size of walking gear to your dog’s measurements. Check the fastening style before ordering.","original":"1c7x7hl","subtitle":"1ji3x54","tag":"1f1lxg7"},
  "1ss2vt4": {"group":"","layout":"collection","title":"Set up your cat’s favorite spots","sub":"Find feeding stations, scratching surfaces and toys for indoor cats.","tip":"Measure the space around the feeding or play area, including room to refill bowls or open doors.","original":"1kbpoww","subtitle":"35679d","tag":"4bwkps"},
  "gycd1n": {"group":"gifts","layout":"shelf","title":"A little character for your desk","sub":"From sculptural trays to playful lights, find a detail that makes a workspace yours.","tip":"Check the footprint of a desk accessory. For lights and electronics, look for the required cable or battery.","original":"1spds9h","subtitle":"b84r1z","tag":"1dyli2l"},
  "1ot9bbc": {"group":"","layout":"collection","title":"A changing station within reach","sub":"Organize diapers, wipes and spare clothes with caddies and woven baskets.","tip":"Measure the shelf or changing table first. Leave room around the handles if you plan to move the caddy.","original":"15rxtmo","subtitle":"1yr7k0j","tag":"obzv9i"},
  "dvyv9z": {"group":"storage","layout":"shelf","title":"Clear the kitchen counter","sub":"Make room for utensils, tea bags and spice jars with organizers sized for your drawers.","tip":"Measure drawer width, depth and height. For an expandable tray, check both its smallest and largest width.","original":"ajpsje","subtitle":"1a85byu","tag":"xvtnhu"},
  "1dt6cd8": {"group":"family","layout":"story","title":"Gifts for a night in together","sub":"Explore creative toys, personalized gifts and decorations for family gatherings.","tip":"For a gift, check the age range, any personalization options and whether assembly is needed.","original":"4lh5sf","subtitle":"1oexmm1","tag":"198xuqk"},
  "kz7jq5": {"group":"jewelry","layout":"collection","title":"A closer look at earrings","sub":"Explore studs, hoops and drops, then find a chain or bracelet to pair with them.","tip":"Compare hoop diameter or drop length with a pair you own. Check the listing for the closure and number of pieces.","original":"k2hsxd","subtitle":"1pgd3ps","tag":"1hc1dmx"},
  "18atujg": {"group":"fashion","layout":"shelf","title":"Start with the denim","sub":"Pick a rise and leg shape, then build a look with a knit or a blouse.","tip":"Lay your favorite jeans flat and measure the rise and inseam. Compare those numbers with the sizing for the cut you want.","original":"16vdbje","subtitle":"xrdpnq","tag":"clw1u9"},
  "gv3x6i": {"group":"tools","layout":"collection","title":"For the jobs on your list","sub":"Explore tools for car care, outdoor lighting and everyday kitchen prep.","tip":"Check whether a tool needs a separate power supply or attachment. Compare the package contents before ordering.","original":"wm53ph","subtitle":"mcy4jr","tag":"sf6190"},
  "1pha0xj": {"group":"gifts","layout":"story","title":"Objects with a playful streak","sub":"Meet the animated cables, unusual ornaments and lights in the collection.","tip":"For a powered accessory, check the connector and cable length against the device you already use.","original":"1mu4xnt","subtitle":"4ns8dx","tag":"6y40r2"},
  "17yevkh": {"group":"","layout":"collection","title":"Take the afternoon outside","sub":"Explore garden accents, outdoor cooking gear and games for family time.","tip":"Check the product dimensions and whether the materials are intended for outdoor use.","original":"19i205o","subtitle":"1rpirb8","tag":"1377x3y"},
  "4s7dh": {"group":"jewelry","layout":"story","title":"Layer a chain. Add a charm.","sub":"Choose necklaces and bracelets by length, shape and finish.","tip":"Measure a chain you wear often from clasp to end. Allow different lengths if you want pendants to sit apart.","original":"nvzk89","subtitle":"1kzpwbs","tag":"1hc1dmx"},
  "fubbdb": {"group":"fashion","layout":"shelf","title":"A closet full of color","sub":"Choose a print, try a stripe or pull together a soft knit look.","tip":"Read the fabric and care notes for each piece. Check the length against a similar garment you like.","original":"1gz2ime","subtitle":"ix5ub5","tag":"1hc1dmx"},
  "3vunwm": {"group":"","layout":"collection","title":"Knitwear to build an outfit around","sub":"Pair a cardigan or sweater with denim from the collection.","tip":"For layering, compare the shoulder and chest measurements with a sweater you already wear over a shirt.","original":"jqk736","subtitle":"m0vwd4","tag":"1avtcjm"},
  "16xf6ea": {"group":"","layout":"shelf","title":"What will you make next?","sub":"Explore puzzles, hands-on craft kits and games to share.","tip":"Check the piece count, recommended age and any supplies you need to provide before starting a project.","original":"v4h8ge","subtitle":"n48b9k","tag":"81f7tf"},
  "lt9n0i": {"group":"storage","layout":"collection","title":"Find space behind the cabinet door","sub":"Make use of deep shelves, awkward corners and unused vertical space.","tip":"Measure the opening as well as the shelf. Hinges and pipes can reduce the usable space inside a cabinet.","original":"rs4oi1","subtitle":"qdwaz7","tag":"sf6190"},
  "1o4ny57": {"group":"jewelry","layout":"shelf","title":"Wear a favorite story","sub":"Browse character charms, pendants and studs inspired by familiar worlds.","tip":"Check whether a pendant comes with a chain and whether an earring is sold singly or as a pair.","original":"u63thw","subtitle":"1ighrcf","tag":"1hc1dmx"},
  "1yb2esk": {"group":"","layout":"story","title":"Stack your own beach colors","sub":"Mix bracelets, anklets and charms in the shades you like.","tip":"Measure where the piece will sit. Compare that measurement with the listed length and adjustment range.","original":"1imyii2","subtitle":"18ykoh8","tag":"dg6c6g"},
  "l1mfho": {"group":"","layout":"collection","title":"Skincare by formula","sub":"Compare serums, oils and moisturizers by their listed ingredients and format.","tip":"Read the full ingredient list and directions on the product label before use.","original":"g22kmh","subtitle":"1fa748l","tag":"w19ks0"},
  "1cn79o7": {"group":"","layout":"shelf","title":"From opening a bottle to clearing the table","sub":"Explore bar accessories, kitchen tools and small storage solutions.","tip":"For glassware, compare capacity and height with your shelves. Check the care instructions before washing.","original":"cmuu3e","subtitle":"15ai9jr","tag":"q316ag"},
  "jb1c2": {"group":"","layout":"story","title":"A basket for every little thing","sub":"Compare quilted organizers and woven baskets for nursery shelves and changing areas.","tip":"Choose dividers for smaller supplies and an open basket for folded clothes. Compare the base size with your shelf.","original":"1rnbtko","subtitle":"142qixq","tag":"236nni"},
  "2xz0pw": {"group":"","layout":"shelf","title":"Make room for the milk foam","sub":"Find frothers and mugs for a cappuccino, latte or hot chocolate at home.","tip":"Consider the volume you froth at once. Check the maximum fill mark and the size of the cup you serve it in.","original":"2oh96t","subtitle":"8ggl08","tag":"s7o4fp"},
  "ylct5": {"group":"","layout":"collection","title":"Choose your coloring project","sub":"From pajamas to blankets, pick a canvas for your next family activity.","tip":"Look for the project size, marker list and washing instructions. Check whether extra supplies are needed.","original":"uid3js","subtitle":"1xd9p14","tag":"1g560vq"},
  "bw3428": {"group":"","layout":"shelf","title":"Pack for the next session","sub":"Browse gym bags, training accessories and activewear.","tip":"Compare the size of your gear with the bag compartments and check the sizing notes for apparel.","original":"184kgul","subtitle":"k9tcv6","tag":"1ebrim6"},
  "1p9x8lb": {"group":"","layout":"collection","title":"A place to eat, play and rest","sub":"Shop by daily routine, from feeding and grooming to walks and naps.","tip":"Check bowl capacity and bed dimensions against what your pet uses now. For a toy, compare the size with your pet.","original":"sokz91","subtitle":"umxedj","tag":"55wwxv"},
  "48o93p": {"group":"bags","layout":"collection","title":"Pack by compartment","sub":"Sort toiletries, cables and everyday essentials into bags for the trip ahead.","tip":"Measure the space inside your luggage before choosing a pouch. Check whether the organizer opens flat or hangs.","original":"90g8p5","subtitle":"3vkpb6","tag":"22atpk"},
  "1vmgrom": {"group":"","layout":"story","title":"Set up the garage and the kitchen","sub":"Find cleaning brushes, prep tools and lighting for the places you work.","tip":"Check which accessories are supplied and which fittings or batteries you need to provide.","original":"doqp6o","subtitle":"1spv2sx","tag":"52765e"},
  "1egk0zw": {"group":"","layout":"shelf","title":"Build a quieter bedtime routine","sub":"Browse bedding, sleep accessories and pieces for the room around you.","tip":"Measure mattress width, length and depth before choosing layers. Check the care label for washing instructions.","original":"2o0fkb","subtitle":"1tjjq9h","tag":"1u980jk"},
  "s9lrhf": {"group":"","layout":"collection","title":"Make room for a home workout","sub":"Explore mats, stability tools and resistance equipment by training space.","tip":"Measure the clear floor space available for a mat. Check product dimensions and the stated resistance or weight.","original":"b3w70h","subtitle":"to7tzo","tag":"5e8vv2"},
  "1lvyzog": {"group":"","layout":"story","title":"Create a corner for your cat","sub":"Plan a spot for scratching, feeding or curling up by the window.","tip":"For a wall-mounted scratcher, check the mounting instructions and available wall space before choosing a size.","original":"10t448f","subtitle":"1466bu3","tag":"jby9oy"},
  "dajlg": {"group":"","layout":"collection","title":"Choose the tools for your hairstyle","sub":"Compare brushes, curling tools and dryer attachments for your routine.","tip":"For attachments, check the exact model and nozzle diameter. For a styling tool, check voltage and plug type.","original":"6xvm1a","subtitle":"xzmnn","tag":"1d5l25s"},
  "owjc35": {"group":"","layout":"shelf","title":"Compare training gear by load","sub":"Browse weighted gear, resistance tools and equipment for core work.","tip":"Check whether a weight is listed per item or per set. Compare the adjustment range and what is included.","original":"b6twh8","subtitle":"1jdmylv","tag":"1f1jyi9"},
  "ugllyg": {"group":"","layout":"collection","title":"Bring playtime indoors","sub":"Choose toys, perches and feeding accessories for an indoor cat.","tip":"Check the footprint and mounting method of a perch, or the play space needed for an interactive toy.","original":"uherme","subtitle":"1494z3","tag":"at30ss"},
};

export function profile(site: EcomSite) {
  const info=profiles[key(site.slug)];
  return site.shopSelection ? {...info,group:"",tip:site.shopSelection.tip} : info;
}

const collections: Record<string, [string, RegExp][]> = {
  jewelry: [["Earrings", /earring|ear crawler|huggie|hoop|studs?\b/i], ["Bracelets & hand chains", /bracelet|hand chain|bangle|cuff/i], ["Necklaces & chains", /necklace|pendant|chain|choker/i], ["Rings", /\brings?\b/i]],
  craft: [["Hoodies", /hoodie/i], ["Pajamas", /pajama|sleepwear/i], ["T-shirts", /shirt|tee\b/i], ["Blankets", /blanket/i]],
  bags: [["Toiletry & cosmetic bags", /toiletr|makeup|cosmetic|dopp|wash bag/i], ["Backpacks", /back\s?pack|school bag/i], ["Sling & crossbody", /sling|crossbody/i], ["Organizers", /organizer|case|cube|pouch/i]],
  fashion: [["Sleepwear", /pajama/i], ["Shorts & jumpsuits", /shorts|jumpsuit/i], ["Denim & pants", /jean|denim|pant|trouser|legging/i], ["Dresses & skirts", /dress|skirt/i], ["Knitwear", /sweater|knit|cardigan|pullover/i], ["Tops", /top\b|blouse|shirt|tee\b/i]],
  storage: [["Turntables", /turntable/i], ["Drawers & utensils", /drawer|utensil/i], ["Bathroom", /toiletry|tissue|toilet|toothbrush/i], ["Kitchen storage", /spice|lid|rack|pan\b|bottle|tea bag|cabinet|cookware|bakeware|straw/i]],
  gifts: [["Lighting", /lamp|light|lantern/i], ["Tech accessories", /charg|cable|phone|power bank/i], ["Home accents", /sculptur|ceramic|decor|figurine|ornament|tray|cabinet|table|chair|sofa|indoor|mountain water|massage|hanger/i], ["Style & accessories", /beanie|waist bag|necklace|enamel pin|knee support/i], ["Pet supplies", /pet |dog |cat /i], ["Kitchen & bar", /bottle opener|mug/i]],
  pets: [["Food & water", /bowl|water|feeder|fountain|treat/i], ["Beds & furniture", /house|tree|bed\b|lounger/i], ["Toys & scratchers", /ball|scratch|toy|puzzle|rope|play|rolling/i], ["Grooming", /groom|brush|comb/i]],
  tools: [["Car care", /tire|car\b|vehicle|dash cam/i], ["Pet supplies", /dog|pet\b|cat\b/i], ["Lighting", /motion|light|lamp|projector/i], ["Tools & repair", /tool kit|wire strip|painting|gauge/i], ["Kitchen", /kitchen|utensil|silicone|teak|serving|chopper|knife|peeler|salt|sponge|slicer|spiralizer|sealer/i]],
  family: [["Personalized gifts", /personalized/i], ["Garden & outdoors", /solar|garden|camping|watering/i], ["Toys & games", /kids|toy|stunt|remote control|interactive|learning|amphibious/i]],
};

export function collectionId(p: EcomProduct, group: string) {
  const match = collections[group]?.findIndex(([,re]) => re.test(p.name)) ?? -1;
  return match < 0 ? "more" : "browse-" + match;
}

// Vue uniquement : aucun changement de prix, de stock ou de référence dans le catalogue.
export function discoverySite(site: EcomSite): EcomSite {
  if (site.shopSelection) {
    const byHandle = new Map(site.products.map(p => [p.handle,p]));
    const products:EcomProduct[]=[];
    const categories=site.shopSelection.groups.flatMap((group,i)=>{
      const id="selection-"+i;
      const start=products.length;
      for(const handle of group.handles){
        const p=byHandle.get(handle);
        if(!p) continue;
        products.push({...p,category:id});
        byHandle.delete(handle);
      }
      return start===products.length?[]:[{id,label:group.label,blurb:"",imageUrl:products[start].imageUrl}];
    });
    if(products.length)return {...site,products,categories};
  }
  const info = profile(site);
  if (!info && site.composition == null) return site;
  const groups = info && collections[info.group];
  const products = groups ? site.products.map(p => ({ ...p, category:collectionId(p,info.group) })) : site.products;
  const categories = groups ? [...groups.map(([label],i) => ({ id:"browse-"+i,label })),{ id:"more", label:"More finds" }]
    .map(c => ({ ...c,blurb:"",imageUrl:products.find(p => p.category === c.id && p.imageUrl)?.imageUrl }))
    : site.categories;
  return {
    ...site, products,
    categories:categories.filter(c => products.some(p => p.category === c.id)),
    ...(info && key(site.heroTitle) === info.original ? { heroTitle:info.title } : {}),
    ...(info && key(site.heroSubtitle) === info.subtitle ? { heroSubtitle:info.sub } : {}),
    ...(info && key(site.tagline) === info.tag ? { tagline:site.brandName } : {}),
  };
}
