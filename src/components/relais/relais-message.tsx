"use client";

import { useRef, useState } from "react";
import { Paperclip, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Surface, PanelTitle } from "@/components/phoenix/ui";
import { RelaisEditor } from "@/components/relais/editor";
import { api, previewOf } from "@/components/relais/shared";
import { cn } from "@/lib/utils";
import { VARIABLES, type RelaisAttachment, type RelaisTemplate } from "@/lib/relais/types";
import { DropOverlay, FileChip, FilePreview, UploadingChip, storedView, useFileDrop, useNoNavigateOnDrop, type FileView } from "@/components/relais/attachments";

/** L'onglet « Message » : le texte envoyé quand on lance un envoi. */
export function RelaisMessage({ templates, onChange }: { templates: RelaisTemplate[]; onChange: () => void }) {
  /* Le message choisi est désigné par son identifiant, et la frappe en cours
     vit à côté : la liste peut se rafraîchir sans écraser ce qui est tapé, et
     aucun effet ne recopie les props dans l'état. */
  const [currentId, setCurrentId] = useState<string>(
    () => (templates.find((template) => template.isDefault) ?? templates[0])?.id ?? "",
  );
  const [draft, setDraft] = useState<RelaisTemplate | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState<{ key: string; name: string }[]>([]);
  const [preview, setPreview] = useState<FileView | null>(null);

  const base = templates.find((template) => template.id === currentId) ?? templates[0] ?? null;
  const current = draft && base && draft.id === base.id ? draft : base;

  useNoNavigateOnDrop();
  const drop = useFileDrop((files) => void attach(files));

  /* Un fichier arrive après la frappe : on l'ajoute à l'état du moment, pas à celui du clic. */
  async function attach(files: File[]) {
    const target = base?.id;
    if (!target) return;
    await Promise.all(
      files.map(async (file) => {
        const key = `${file.name}-${Math.random()}`;
        setUploading((list) => [...list, { key, name: file.name }]);
        const body = new FormData();
        body.append("file", file);
        try {
          const result = await api<{ attachment: RelaisAttachment }>("/api/relais/upload", { method: "POST", body });
          setDraft((previous) => {
            const now = previous && previous.id === target ? previous : templates.find((template) => template.id === target);
            return now ? { ...now, attachments: [...now.attachments, result.attachment] } : previous;
          });
          setDirty(true);
        } catch (error) {
          toast.error(`${file.name} : ${error instanceof Error ? error.message : "envoi du fichier impossible"}`);
        } finally {
          setUploading((list) => list.filter((item) => item.key !== key));
        }
      }),
    );
  }

  if (!current) return <p className="text-[13px] text-slate-500">Chargement…</p>;

  const patch = (changes: Partial<RelaisTemplate>) => {
    setDraft({ ...current, ...changes });
    setDirty(true);
  };

  const pick = (id: string) => {
    setCurrentId(id);
    setDraft(null);
    setDirty(false);
  };

  async function save() {
    if (!current) return;
    setBusy(true);
    try {
      await api("/api/relais/templates", {
        method: "PATCH",
        body: JSON.stringify({
          id: current.id,
          name: current.name,
          subject: current.subject,
          bodyHtml: current.bodyHtml,
          attachments: current.attachments,
        }),
      });
      toast.success("Message enregistré.");
      setDraft(null);
      setDirty(false);
      onChange();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Enregistrement impossible");
    } finally {
      setBusy(false);
    }
  }

  async function createNew() {
    try {
      const result = await api<{ template: RelaisTemplate }>("/api/relais/templates", { method: "POST", body: JSON.stringify({ name: "Nouveau message" }) });
      pick(result.template.id);
      onChange();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Création impossible");
    }
  }

  async function markDefault() {
    if (!current) return;
    try {
      await api("/api/relais/templates", { method: "PATCH", body: JSON.stringify({ id: current.id, isDefault: true }) });
      toast.success("Message par défaut.");
      onChange();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Modification impossible");
    }
  }

  async function remove() {
    if (!current) return;
    if (!window.confirm(`Supprimer « ${current.name} » ?`)) return;
    try {
      await api("/api/relais/templates", { method: "DELETE", body: JSON.stringify({ id: current.id }) });
      pick(templates.find((template) => template.id !== current.id)?.id ?? "");
      onChange();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Suppression impossible");
    }
  }

  function upload(event: React.ChangeEvent<HTMLInputElement>) {
    void attach(Array.from(event.target.files ?? []));
    if (fileRef.current) fileRef.current.value = "";
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {templates.map((template) => (
            <button
              key={template.id}
              onClick={() => {
                if (dirty && !window.confirm("Changer de message sans enregistrer ?")) return;
                pick(template.id);
              }}
              className={cn(
                "rounded-full px-3.5 py-1.5 text-[13px] transition",
                current.id === template.id ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900" : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300",
              )}
            >
              {template.name}
              {template.isDefault ? " ★" : ""}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={createNew}>
            <Plus className="mr-1.5 h-4 w-4" /> Nouveau
          </Button>
          <Button onClick={save} disabled={busy || !dirty}>
            {busy ? "…" : dirty ? "Enregistrer" : "Enregistré"}
          </Button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_300px]">
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Nom du message (interne)</Label>
              <Input value={current.name} onChange={(event) => patch({ name: event.target.value })} />
            </div>
            <div>
              <Label>Objet</Label>
              <Input value={current.subject} onChange={(event) => patch({ subject: event.target.value })} placeholder="Bonjour {{prenom}}" />
            </div>
          </div>

          <div>
            <Label>Contenu</Label>
            <RelaisEditor
              value={current.bodyHtml}
              onChange={(html) => patch({ bodyHtml: html })}
              placeholder="Écris ton message…"
              variables={VARIABLES}
              minHeight={320}
            />
          </div>

          <div className="relative rounded-xl" {...drop.bind}>
            <DropOverlay show={drop.over} label="Dépose pour joindre au message" />
            <Label>Pièces jointes</Label>
            <div className="flex flex-wrap items-center gap-2">
              {current.attachments.map((file) => (
                <FileChip
                  key={file.stored}
                  file={storedView(file)}
                  onOpen={setPreview}
                  onRemove={() => patch({ attachments: current.attachments.filter((item) => item.stored !== file.stored) })}
                />
              ))}
              {uploading.map((item) => (
                <UploadingChip key={item.key} name={item.name} />
              ))}
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-3 py-2 text-xs text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-900">
                <Paperclip className="h-3.5 w-3.5" /> Ajouter des fichiers
                <input ref={fileRef} type="file" multiple className="hidden" onChange={upload} />
              </label>
            </div>
            <p className="mt-1.5 text-[12px] text-slate-500">Glisse tes fichiers sur cette zone, ou clique. 20 Mo par fichier ; au-delà de 5 Mo au total, les mails partent plus lentement.</p>
            <FilePreview file={preview} onClose={() => setPreview(null)} />
          </div>

          <div className="flex gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            {!current.isDefault ? (
              <Button size="sm" variant="outline" onClick={markDefault}>
                Définir par défaut
              </Button>
            ) : null}
            {templates.length > 1 ? (
              <Button size="sm" variant="ghost" className="ml-auto text-rose-600" onClick={remove}>
                Supprimer ce message
              </Button>
            ) : null}
          </div>
        </div>

        <aside className="space-y-4">
          <Surface accent="violet" className="p-4">
            <PanelTitle accent="violet">Aperçu</PanelTitle>
            <div className="mt-2.5 rounded-lg border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-950">
              <p className="mb-2 border-b border-slate-100 pb-2 text-[13px] font-medium dark:border-slate-800">
                {previewOf(current.subject) || "(objet vide)"}
              </p>
              <div
                className="relais-body max-h-72 overflow-y-auto text-[13px] leading-relaxed"
                dangerouslySetInnerHTML={{ __html: previewOf(current.bodyHtml) || "<p>(vide)</p>" }}
              />
            </div>
            <p className="mt-1.5 text-[12px] text-slate-500">Exemple avec Marie Dupont, Boîte SARL.</p>
          </Surface>

          <Surface plain className="p-4">
            <PanelTitle>Variables</PanelTitle>
            <ul className="mt-2.5 space-y-1.5 text-[12px] text-slate-500">
              <li>
                <code className="text-slate-700 dark:text-slate-300">{"{{prenom}}"}</code> — premier mot du nom, sinon le début de l&apos;adresse
              </li>
              <li>
                <code className="text-slate-700 dark:text-slate-300">{"{{nom_complet}}"}</code> — le nom entier
              </li>
              <li>
                <code className="text-slate-700 dark:text-slate-300">{"{{entreprise}}"}</code> — la société
              </li>
              <li>
                <code className="text-slate-700 dark:text-slate-300">{"{{email}}"}</code> — son adresse
              </li>
              <li>
                <code className="text-slate-700 dark:text-slate-300">{"{{expediteur}}"}</code> — le nom de la boîte qui envoie
              </li>
            </ul>
          </Surface>
        </aside>
      </div>
    </div>
  );
}
