import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { publicBase } from "@/lib/ecom-sites/media-store";
import { absoluteImage, footerMenuOf, mainMenuOf, pagesOf, policiesOf, productInput, type MenuTarget } from "@/lib/ecom-sites/shopify-map";
import type { EcomSite } from "@/lib/ecom-sites/types";
import { decryptSecret, encryptSecret } from "@/lib/relais/secret";
import { STORAGE_ROOT } from "@/lib/storage-root";

/**
 * Envoyer une boutique du générateur sur un compte Shopify, en un clic.
 *
 * Chaque compte Shopify a sa propre app (Dev Dashboard) : l'échange « client
 * credentials » ne marche que si l'app et la boutique sont dans la même
 * organisation. On garde donc un accès par boutique, secret chiffré. Le design
 * de l'accueil ne part pas : écrire dans un thème demande une dérogation de
 * Shopify. Tout le reste est rejouable — même adresse, mise à jour sur place.
 */

const API_VERSION = "2026-10";
export const PUSH_SCOPES = ["write_products", "write_publications", "write_files", "write_content", "write_online_store_navigation", "write_legal_policies"];

type Counts = { products: number; collections: number; pages: number; policies: number };
type LastPush = { at: string; shopName: string; counts: Counts; warnings: string[] };
type Link = { shop: string; clientId: string; secret: string; lastPush?: LastPush };
export type PushJob = { running: boolean; label: string; done: number; total: number; error?: string };

const FILE = path.join(STORAGE_ROOT, ".msgate-cache", "shopify-links.json");
const state = ((globalThis as typeof globalThis & { __msgateShopifyPush?: { jobs: Map<string, PushJob>; queue: Promise<unknown> } }).__msgateShopifyPush ??= {
  jobs: new Map(),
  queue: Promise.resolve(),
});

async function readLinks(): Promise<Record<string, Link>> {
  try {
    return JSON.parse(await readFile(FILE, "utf8")) as Record<string, Link>;
  } catch (error) {
    // Seul un fichier absent veut dire « aucun accès » : un fichier illisible ne doit pas être écrasé.
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw error;
  }
}

function saveLink(siteId: string, change: (link: Link | undefined) => Link) {
  const run = state.queue.then(async () => {
    const links = await readLinks();
    links[siteId] = change(links[siteId]);
    await mkdir(path.dirname(FILE), { recursive: true });
    await writeFile(`${FILE}.tmp`, JSON.stringify(links, null, 2), { encoding: "utf8", mode: 0o600 });
    await rename(`${FILE}.tmp`, FILE);
  });
  state.queue = run.catch(() => undefined);
  return run;
}

/** Ce que l'écran a le droit de voir : jamais le secret. */
export async function pushStatus(siteId: string) {
  const link = (await readLinks())[siteId];
  return {
    connected: Boolean(link),
    shop: link?.shop ?? "",
    clientId: link?.clientId ?? "",
    lastPush: link?.lastPush ?? null,
    job: state.jobs.get(siteId) ?? null,
    scopes: PUSH_SCOPES.join(","),
  };
}

/** « abc », « abc.myshopify.com » ou l'adresse de l'admin → « abc.myshopify.com ». Rien d'autre ne passe. */
export function normalizeShop(input: string) {
  const text = input.trim().toLowerCase().replace(/^https?:\/\//, "");
  const name = text.match(/^admin\.shopify\.com\/store\/([a-z0-9][a-z0-9-]*)/)?.[1] ?? text.match(/^([a-z0-9][a-z0-9-]*)(?:\.myshopify\.com)?(?:\/.*)?$/)?.[1];
  return name ? `${name}.myshopify.com` : null;
}

async function requestToken(shop: string, clientId: string, clientSecret: string) {
  const res = await fetch(`https://${shop}/admin/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: clientId, client_secret: clientSecret }),
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const text = await res.text();
  if (!res.ok) {
    if (text.includes("shop_not_permitted")) throw new Error("L'app n'est pas dans le même compte Shopify que la boutique. Crée-la en étant connecté à ce compte.");
    if (text.includes("app_not_installed")) throw new Error("L'app n'est pas encore installée sur la boutique : clique sur « Install app » dans le Dev Dashboard.");
    if (res.status === 404) throw new Error(`Boutique introuvable : ${shop}`);
    throw new Error("Shopify refuse la connexion : vérifie le Client ID, le Client secret, et que l'app est installée.");
  }
  let body: { access_token?: string; scope?: string };
  try {
    body = JSON.parse(text) as { access_token?: string; scope?: string };
  } catch {
    throw new Error("Shopify a répondu autre chose qu'un accès : vérifie l'adresse de la boutique.");
  }
  if (!body.access_token) throw new Error("Shopify n'a pas rendu d'accès.");
  const granted = new Set((body.scope ?? "").split(",").map((scope) => scope.trim()));
  const missing = PUSH_SCOPES.filter((scope) => !granted.has(scope));
  if (missing.length) throw new Error(`Il manque des droits à l'app : ${missing.join(", ")}. Ajoute-les, publie une nouvelle version, puis valide la mise à jour sur la boutique.`);
  return body.access_token;
}

type UserError = { message: string };
type Gql = <T>(query: string, variables?: Record<string, unknown>) => Promise<T>;

function graphqlFor(shop: string, token: string): Gql {
  return async <T,>(query: string, variables?: Record<string, unknown>) => {
    for (let attempt = 0; ; attempt += 1) {
      const res = await fetch(`https://${shop}/admin/api/${API_VERSION}/graphql.json`, {
        method: "POST",
        headers: { "X-Shopify-Access-Token": token, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ query, variables }),
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(60_000),
      });
      const text = await res.text();
      let body: { data?: T; errors?: Array<{ message: string; extensions?: { code?: string } }> | string } = {};
      try {
        body = JSON.parse(text) as typeof body;
      } catch {
        // Une page d'erreur HTML : le statut suffit au message.
      }
      const errors = Array.isArray(body.errors) ? body.errors : body.errors ? [{ message: String(body.errors), extensions: undefined }] : [];
      const throttled = res.status === 429 || errors.some((error) => error.extensions?.code === "THROTTLED");
      if (throttled && attempt < 6) {
        await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
        continue;
      }
      if (errors.length) throw new Error(errors.map((error) => error.message).join(" · ").slice(0, 300));
      if (!res.ok || !body.data) throw new Error(`Shopify ${res.status}`);
      return body.data;
    }
  };
}

function check(errors: UserError[] | undefined) {
  if (errors?.length) throw new Error(errors.map((error) => error.message).join(" · ").slice(0, 300));
}

export const QUERIES = {
  shop: `query { shop { name currencyCode } productsCount { count } publications(first: 20) { nodes { id channels(first: 5) { nodes { name handle } } } } }`,
  collection: `query($handle: String!) { collectionByIdentifier(identifier: { handle: $handle }) { id } }`,
  collectionCreate: `mutation($collection: CollectionCreateInput!) { collectionCreate(collection: $collection) { collection { id } userErrors { message } } }`,
  product: `mutation($input: ProductSetInput!, $identifier: ProductSetIdentifiers) { productSet(input: $input, identifier: $identifier, synchronous: true) { product { id } userErrors { message } } }`,
  publish: `mutation($id: ID!, $input: [PublicationInput!]!) { publishablePublish(id: $id, input: $input) { userErrors { message } } }`,
  pages: `query($query: String!) { pages(first: 5, query: $query) { nodes { id handle } } }`,
  pageCreate: `mutation($page: PageCreateInput!) { pageCreate(page: $page) { page { id } userErrors { message } } }`,
  pageUpdate: `mutation($id: ID!, $page: PageUpdateInput!) { pageUpdate(id: $id, page: $page) { page { id } userErrors { message } } }`,
  policy: `mutation($shopPolicy: ShopPolicyInput!) { shopPolicyUpdate(shopPolicy: $shopPolicy) { shopPolicy { id } userErrors { message } } }`,
  menus: `query { menus(first: 50) { nodes { id handle title } } }`,
  menuUpdate: `mutation($id: ID!, $title: String!, $items: [MenuItemUpdateInput!]!) { menuUpdate(id: $id, title: $title, items: $items) { userErrors { message } } }`,
  menuCreate: `mutation($title: String!, $handle: String!, $items: [MenuItemCreateInput!]!) { menuCreate(title: $title, handle: $handle, items: $items) { userErrors { message } } }`,
};

type ShopInfo = {
  shop: { name: string; currencyCode: string };
  productsCount: { count: number } | null;
  publications: { nodes: Array<{ id: string; channels: { nodes: Array<{ name: string; handle: string }> } }> };
};

async function run(site: EcomSite, gql: Gql, info: ShopInfo, job: PushJob): Promise<LastPush> {
  const base = publicBase();
  const warnings: string[] = [];
  const counts: Counts = { products: 0, collections: 0, pages: 0, policies: 0 };
  const pages = pagesOf(site, base);
  const policies = policiesOf(site);
  // Une catégorie sans produit ferait une collection vide.
  const categories = site.categories.filter((category) => site.products.some((product) => product.category === category.id));
  job.total = categories.length + site.products.length + pages.length + policies.length + 2;
  const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

  /** Un élément refusé n'arrête pas les autres : il est nommé dans le bilan. */
  const step = async (label: string, work: () => Promise<void>) => {
    job.label = label;
    try {
      await work();
    } catch (error) {
      warnings.push(`${label} : ${message(error)}`);
    }
    job.done += 1;
  };

  if (info.shop.currencyCode !== site.currency)
    warnings.push(`La boutique Shopify est en ${info.shop.currencyCode}, tes prix sont en ${site.currency} : change la devise dans Shopify (Settings → General).`);
  const online = info.publications.nodes.find((node) => node.channels.nodes.some((channel) => channel.handle === "online_store" || channel.name === "Online Store"));
  if (!online) warnings.push("Canal « Online Store » introuvable : les produits sont créés mais pas affichés sur la boutique.");
  const publish = async (id: string) => {
    if (!online) return;
    const data = await gql<{ publishablePublish: { userErrors: UserError[] } }>(QUERIES.publish, { id, input: [{ publicationId: online.id }] });
    check(data.publishablePublish.userErrors);
  };

  const collectionIds = new Map<string, string>();
  for (const category of categories) {
    await step(`Collection ${category.label}`, async () => {
      const handle = category.id.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "collection";
      const found = await gql<{ collectionByIdentifier: { id: string } | null }>(QUERIES.collection, { handle });
      let id = found.collectionByIdentifier?.id;
      if (!id) {
        const image = absoluteImage(category.imageUrl, base);
        const made = await gql<{ collectionCreate: { collection: { id: string } | null; userErrors: UserError[] } }>(QUERIES.collectionCreate, {
          collection: { title: category.label, handle, descriptionHtml: category.blurb ? `<p>${category.blurb.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p>` : "", ...(image ? { image: { src: image } } : {}) },
        });
        check(made.collectionCreate.userErrors);
        id = made.collectionCreate.collection?.id;
      }
      if (!id) throw new Error("non créée");
      collectionIds.set(category.id, id);
      counts.collections += 1;
      await publish(id);
    });
  }

  for (const product of site.products) {
    await step(product.name, async () => {
      const collection = collectionIds.get(product.category);
      const input = productInput(site, product, base, collection ? [collection] : []);
      if (!input.files) warnings.push(`${product.name} : pas d'image publique, à ajouter dans Shopify.`);
      const data = await gql<{ productSet: { product: { id: string } | null; userErrors: UserError[] } }>(QUERIES.product, { input, identifier: { handle: product.handle } });
      check(data.productSet.userErrors);
      if (!data.productSet.product) throw new Error("non créé");
      counts.products += 1;
      await publish(data.productSet.product.id);
    });
  }

  const pageIds = new Map<string, string>();
  for (const page of pages) {
    await step(`Page ${page.title}`, async () => {
      const found = await gql<{ pages: { nodes: Array<{ id: string; handle: string }> } }>(QUERIES.pages, { query: `handle:'${page.handle}'` });
      let id = found.pages.nodes.find((node) => node.handle === page.handle)?.id;
      if (id) {
        const data = await gql<{ pageUpdate: { userErrors: UserError[] } }>(QUERIES.pageUpdate, { id, page: { ...page, isPublished: true } });
        check(data.pageUpdate.userErrors);
      } else {
        const data = await gql<{ pageCreate: { page: { id: string } | null; userErrors: UserError[] } }>(QUERIES.pageCreate, { page: { ...page, isPublished: true } });
        check(data.pageCreate.userErrors);
        id = data.pageCreate.page?.id;
      }
      if (!id) throw new Error("non créée");
      pageIds.set(page.handle, id);
      counts.pages += 1;
    });
  }

  const policyIds = new Map<string, string>();
  for (const policy of policies) {
    await step(policy.title, async () => {
      const data = await gql<{ shopPolicyUpdate: { shopPolicy: { id: string } | null; userErrors: UserError[] } }>(QUERIES.policy, { shopPolicy: { type: policy.type, body: policy.body } });
      check(data.shopPolicyUpdate.userErrors);
      if (data.shopPolicyUpdate.shopPolicy) policyIds.set(policy.type, data.shopPolicyUpdate.shopPolicy.id);
      counts.policies += 1;
    });
  }

  const menuItem = (item: MenuTarget) => {
    if (item.kind === "home") return { title: item.title, type: "FRONTPAGE", url: "/" };
    if (item.kind === "catalog") return { title: item.title, type: "CATALOG", url: "/collections/all" };
    if (item.kind === "url") return { title: item.title, type: "HTTP", url: item.url };
    const resourceId = item.kind === "page" ? pageIds.get(item.handle) : policyIds.get(item.policy);
    return resourceId ? { title: item.title, type: item.kind === "page" ? "PAGE" : "SHOP_POLICY", resourceId } : null;
  };
  for (const [handle, title, targets] of [
    ["main-menu", "Main menu", mainMenuOf(site)],
    ["footer", "Footer menu", footerMenuOf(site)],
  ] as const) {
    await step(title, async () => {
      const items = targets.map(menuItem).filter((item) => item !== null);
      const existing = (await gql<{ menus: { nodes: Array<{ id: string; handle: string; title: string }> } }>(QUERIES.menus)).menus.nodes.find((menu) => menu.handle === handle);
      if (existing) {
        const data = await gql<{ menuUpdate: { userErrors: UserError[] } }>(QUERIES.menuUpdate, { id: existing.id, title: existing.title, items });
        check(data.menuUpdate.userErrors);
      } else {
        const data = await gql<{ menuCreate: { userErrors: UserError[] } }>(QUERIES.menuCreate, { title, handle, items });
        check(data.menuCreate.userErrors);
      }
    });
  }
  return { at: new Date().toISOString(), shopName: info.shop.name, counts, warnings };
}

export type PushInput = { shop?: string; clientId?: string; clientSecret?: string; confirmed?: boolean };
export type PushStart = { started: true } | { needsConfirm: true; shopName: string; products: number };

/**
 * Vérifie l'accès, le garde, puis lance l'envoi en tâche de fond : cinquante
 * produits prennent plus longtemps qu'une requête. L'écran suit par `pushStatus`.
 */
export async function startPush(site: EcomSite, input: PushInput): Promise<PushStart> {
  if (state.jobs.get(site.id)?.running) throw new Error("Un envoi est déjà en cours pour cette boutique.");
  if (!site.products.length) throw new Error("Cette boutique n'a aucun produit à envoyer.");
  const job: PushJob = { running: true, label: "Connexion à Shopify", done: 0, total: 1 };
  state.jobs.set(site.id, job);
  try {
    const saved = (await readLinks())[site.id];
    const shop = input.shop?.trim() ? normalizeShop(input.shop) : (saved?.shop ?? null);
    if (!shop) throw new Error("Adresse Shopify invalide : attendu « ma-boutique.myshopify.com ».");
    const same = saved?.shop === shop;
    const clientId = input.clientId?.trim() || (same ? saved.clientId : "");
    // Un secret gardé ne sert que pour la boutique et l'app avec lesquelles il a été enregistré.
    const clientSecret = input.clientSecret?.trim() || (same && saved.clientId === clientId ? decryptSecret(saved.secret) : "");
    if (!clientId || !clientSecret) throw new Error("Il manque le Client ID ou le Client secret de l'app Shopify.");

    const gql = graphqlFor(shop, await requestToken(shop, clientId, clientSecret));
    const info = await gql<ShopInfo>(QUERIES.shop);
    await saveLink(site.id, () => ({ shop, clientId, secret: encryptSecret(clientSecret), ...(same && saved.lastPush ? { lastPush: saved.lastPush } : {}) }));

    const products = info.productsCount?.count ?? 0;
    if (products > 0 && !(same && saved.lastPush) && !input.confirmed) {
      state.jobs.delete(site.id);
      return { needsConfirm: true, shopName: info.shop.name, products };
    }

    void run(site, gql, info, job)
      .then((lastPush) => saveLink(site.id, (link) => ({ ...link!, lastPush })))
      .catch((error: unknown) => {
        job.error = error instanceof Error ? error.message : String(error);
      })
      .finally(() => {
        job.running = false;
      });
    return { started: true };
  } catch (error) {
    state.jobs.delete(site.id);
    throw error;
  }
}
