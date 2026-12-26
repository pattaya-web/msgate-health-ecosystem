"use client";

/**
 * Le suivi d'un export du Montage, côté navigateur.
 *
 * Le rendu tourne sur le serveur ; ici on l'interroge toutes les deux secondes
 * jusqu'à la fin. La boucle vit en dehors de la page Montage : on peut aller
 * sur une autre page du CRM, le fichier se télécharge quand même à la fin. Si
 * l'onglet est fermé, la vidéo attend sur le serveur et se télécharge au retour.
 */

export type ExportJob = {
  id: string;
  status: "running" | "done" | "error";
  startedAt: string;
  finishedAt?: string;
  url?: string;
  width?: number;
  height?: number;
  fps?: number;
  error?: string;
};

/** `fresh` : la fin de cet export n'a pas encore été montrée dans ce navigateur. */
type Listener = (job: ExportJob | null, fresh: boolean) => void;

const listeners = new Map<string, Set<Listener>>();
const loops = new Set<string>();
const SEEN = "msgate-montage-export-seen";

function seen(key: string) {
  try {
    return window.localStorage.getItem(`${SEEN}:${key}`) ?? "";
  } catch {
    return "";
  }
}

function markSeen(key: string, id: string) {
  try {
    window.localStorage.setItem(`${SEEN}:${key}`, id);
  } catch {
    // Stockage indisponible : la vidéo sera simplement proposée de nouveau.
  }
}

export function downloadExport(url: string) {
  const link = document.createElement("a");
  link.href = `${url}?download=1&name=montage.mp4`;
  link.download = "montage.mp4";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

function emit(key: string, job: ExportJob | null, fresh: boolean) {
  listeners.get(key)?.forEach((listener) => listener(job, fresh));
}

/** S'abonne aux nouvelles de l'export d'un espace ; renvoie la fonction de désabonnement. */
export function onExport(key: string, listener: Listener) {
  let set = listeners.get(key);
  if (!set) listeners.set(key, (set = new Set()));
  set.add(listener);
  return () => {
    set.delete(listener);
  };
}

/**
 * Suit l'export de l'espace jusqu'à sa fin. Une seule boucle par espace ;
 * à la fin, le fichier est téléchargé une fois (jamais deux pour le même export).
 */
export function followExport(key: string, query: string) {
  if (loops.has(key)) return;
  loops.add(key);
  void (async () => {
    let misses = 0;
    try {
      for (;;) {
        let job: ExportJob | null = null;
        try {
          const res = await fetch(`/api/montage/render${query}`, { cache: "no-store" });
          if (!res.ok) throw new Error(String(res.status));
          job = ((await res.json()) as { export?: ExportJob | null }).export ?? null;
          misses = 0;
        } catch {
          // Coupure réseau ou redéploiement : on réessaie un moment avant d'abandonner.
          if (++misses > 30) return;
          await new Promise((resolve) => window.setTimeout(resolve, 3000));
          continue;
        }
        if (!job) return emit(key, null, false);
        if (job.status === "running") {
          emit(key, job, false);
          await new Promise((resolve) => window.setTimeout(resolve, 2000));
          continue;
        }
        const fresh = seen(key) !== job.id;
        if (fresh) {
          markSeen(key, job.id);
          if (job.status === "done" && job.url) downloadExport(job.url);
        }
        return emit(key, job, fresh);
      }
    } finally {
      loops.delete(key);
    }
  })();
}
