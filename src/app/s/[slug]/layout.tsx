import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Anton, Bodoni_Moda, DM_Sans, Fraunces, Fredoka, Inter, Jost, Nunito, Outfit, Playfair_Display, Plus_Jakarta_Sans, Poppins, Space_Grotesk } from "next/font/google";
import { getEcomSiteBySlug } from "@/lib/ecom-sites/store";
import { SESSION_COOKIE, getAuthSecret, verifySession } from "@/lib/auth/session";
import { previewCookieName, verifyPreviewToken } from "@/lib/ecom-sites/preview-link";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], display: "swap", variable: "--f-jakarta" });
// Les polices des styles de boutique (lib/ecom-sites/looks.ts) : chargées seulement si le style les utilise.
const playfair = Playfair_Display({ subsets: ["latin"], display: "swap", variable: "--f-playfair", preload: false });
const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--f-inter", preload: false });
const nunito = Nunito({ subsets: ["latin"], display: "swap", variable: "--f-nunito", preload: false });
const anton = Anton({ subsets: ["latin"], display: "swap", weight: "400", variable: "--f-anton", preload: false });
const dmsans = DM_Sans({ subsets: ["latin"], display: "swap", variable: "--f-dmsans", preload: false });
const bodoni = Bodoni_Moda({ subsets: ["latin"], display: "swap", variable: "--f-bodoni", preload: false });
const jost = Jost({ subsets: ["latin"], display: "swap", variable: "--f-jost", preload: false });
const grotesk = Space_Grotesk({ subsets: ["latin"], display: "swap", variable: "--f-grotesk", preload: false });
const fredoka = Fredoka({ subsets: ["latin"], display: "swap", weight: ["400", "600"], variable: "--f-fredoka", preload: false });
const fraunces = Fraunces({ subsets: ["latin"], display: "swap", variable: "--f-fraunces", preload: false });
const outfit = Outfit({ subsets: ["latin"], display: "swap", variable: "--f-outfit", preload: false });
const poppins = Poppins({ subsets: ["latin"], display: "swap", weight: ["400", "600", "700"], variable: "--f-poppins", preload: false });
const fonts = [jakarta.className, jakarta.variable, playfair.variable, inter.variable, nunito.variable, anton.variable, dmsans.variable, bodoni.variable, jost.variable, grotesk.variable, fredoka.variable, fraunces.variable, outfit.variable, poppins.variable].join(" ");

type Props = { children: React.ReactNode; params: Promise<{ slug: string }> };

/**
 * Les métadonnées de la boutique, pas celles de l'outil.
 *
 * Sans ceci, chaque boutique gardait celles du CRM dans son <head> : la
 * description « Operational health cockpit… », le nom d'application
 * « MSGate », son manifest (introuvable sur le domaine de la boutique, donc
 * en 404). Un relecteur de banque qui ouvre le code de la page voyait ainsi
 * le nom de l'outil sur chaque site. L'icône d'onglet vient de icon.tsx, à
 * côté. Une boutique en brouillon n'est pas indexée.
 */
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const site = await getEcomSiteBySlug(slug);
  if (!site) return { title: "Not found", applicationName: null, manifest: null, appleWebApp: null, description: null };
  return {
    // Le titre par défaut (une page introuvable de la boutique) ; chaque page pose le sien par-dessus.
    title: site.brandName,
    description: (site.tagline || site.heroSubtitle || site.brandName).trim(),
    applicationName: site.brandName,
    manifest: null,
    appleWebApp: { capable: true, title: site.brandName, statusBarStyle: "default" },
    ...(site.status === "draft" ? { robots: { index: false, follow: false } } : {}),
  };
}

/**
 * Une boutique en brouillon n'est visible que d'un compte connecté.
 *
 * Elle naît en brouillon à la génération et passe en ligne par « Publier »,
 * une fois le contrôle passé. Le public (et le domaine de la boutique, où la
 * session du CRM n'existe pas) voit une page d'attente sobre, sans produit ni
 * texte généré.
 */
export default async function EcomSiteLayout({ children, params }: Props) {
  const { slug } = await params;
  const site = await getEcomSiteBySlug(slug);
  if (site?.status === "draft") {
    const jar = await cookies();
    const session = verifySession(jar.get(SESSION_COOKIE)?.value, getAuthSecret());
    // Ou un lien d'aperçu ouvert dans ce navigateur (voir lib/ecom-sites/preview-link).
    const preview = verifyPreviewToken(site.slug, jar.get(previewCookieName(site.slug))?.value, getAuthSecret());
    if (!session && !preview) {
      return (
        <div className={jakarta.className}>
          <main className="flex min-h-screen items-center justify-center bg-[#f8f8f7] px-6 text-center text-[#141414]">
            <div>
              <p className="text-[22px] font-bold">{site.brandName}</p>
              <p className="mt-2 text-[14px] text-[#6b6b6b]">This store is not open yet.</p>
            </div>
          </main>
        </div>
      );
    }
  }
  return <div className={fonts}>{children}</div>;
}
