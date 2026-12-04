import { redirect } from "next/navigation";

/** « Produits à lancer » est remplacé par le pipeline produits (Mainsheet US) : l'ancienne adresse y mène. */
export default function ProduitsALancerPage() {
  redirect("/pipeline");
}
