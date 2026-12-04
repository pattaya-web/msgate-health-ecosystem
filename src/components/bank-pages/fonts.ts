import { Fraunces, Inter, Manrope, Space_Grotesk, Syne } from "next/font/google";

/**
 * Les polices des gabarits de la page agence, en variables CSS : chaque
 * gabarit pioche la sienne (--bf-serif pour Éditorial, --bf-grotesk pour Noir,
 * --bf-inter pour Bento, --bf-display pour Bold, --bf-manrope pour Atlas).
 * Polices variables : une seule requête par famille, toutes les graisses.
 */
const serif = Fraunces({ variable: "--bf-serif", subsets: ["latin"], style: ["normal", "italic"], display: "swap" });
const grotesk = Space_Grotesk({ variable: "--bf-grotesk", subsets: ["latin"], display: "swap" });
const inter = Inter({ variable: "--bf-inter", subsets: ["latin"], display: "swap" });
const display = Syne({ variable: "--bf-display", subsets: ["latin"], display: "swap" });
const manrope = Manrope({ variable: "--bf-manrope", subsets: ["latin"], display: "swap" });

export const bankFontVars = [serif.variable, grotesk.variable, inter.variable, display.variable, manrope.variable].join(" ");
