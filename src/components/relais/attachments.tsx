"use client";

import { useEffect, useRef, useState } from "react";
import { Download, ExternalLink, FileArchive, FileImage, FileSpreadsheet, FileText, File as FileIcon, Film, Loader2, Music, Paperclip, Upload, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/** Ce qu'il faut pour montrer un fichier : son nom, son type, où le lire. */
export type FileView = {
  key: string;
  name: string;
  size?: number;
  type?: string;
  /** L'adresse d'aperçu (même origine, session comprise). */
  href: string;
  downloadHref: string;
};

/** Glisser une pièce jointe d'un mail reçu vers un mail qu'on écrit. */
export const RELAIS_FILE_DRAG = "application/x-relais-file";
export type RelaisFileDrag = { accountId: string; id: string; index: number; filename: string; size: number };

const BY_EXT: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  txt: "text/plain",
  csv: "text/csv",
  mp3: "audio/mpeg",
  mp4: "video/mp4",
  mov: "video/quicktime",
};

function typeOf(name: string, type?: string) {
  const clean = (type ?? "").split(";")[0].trim().toLowerCase();
  if (clean && clean !== "application/octet-stream") return clean;
  return BY_EXT[name.split(".").pop()?.toLowerCase() ?? ""] ?? "application/octet-stream";
}

type Kind = "pdf" | "image" | "text" | "audio" | "video" | "sheet" | "archive" | "other";

function kindOf(name: string, type?: string): Kind {
  const value = typeOf(name, type);
  if (value === "application/pdf") return "pdf";
  if (/^image\/(png|jpe?g|gif|webp|bmp|avif)$/.test(value)) return "image";
  if (value === "text/plain" || value === "text/csv") return "text";
  if (value.startsWith("audio/")) return "audio";
  if (value.startsWith("video/")) return "video";
  if (/sheet|excel|csv/.test(value) || /\.(xlsx?|numbers)$/i.test(name)) return "sheet";
  if (/zip|rar|7z|tar|gzip/.test(value)) return "archive";
  return "other";
}

const ICON: Record<Kind, typeof FileIcon> = {
  pdf: FileText,
  image: FileImage,
  text: FileText,
  audio: Music,
  video: Film,
  sheet: FileSpreadsheet,
  archive: FileArchive,
  other: FileIcon,
};

const TINT: Record<Kind, string> = {
  pdf: "bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300",
  image: "bg-violet-50 text-violet-600 dark:bg-violet-950/50 dark:text-violet-300",
  text: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  audio: "bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300",
  video: "bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-300",
  sheet: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-300",
  archive: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  other: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
};

export function formatSize(bytes?: number) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} Mo`;
}

export function canPreview(file: Pick<FileView, "name" | "type">) {
  return ["pdf", "image", "text", "audio", "video"].includes(kindOf(file.name, file.type));
}

/**
 * Une pièce jointe : un clic l'ouvre en aperçu, la flèche la télécharge, et on
 * peut la glisser sur le bureau (Chrome) ou dans un mail qu'on écrit.
 */
export function FileChip({
  file,
  onOpen,
  onRemove,
  drag,
}: {
  file: FileView;
  onOpen: (file: FileView) => void;
  onRemove?: () => void;
  drag?: RelaisFileDrag;
}) {
  const kind = kindOf(file.name, file.type);
  const Icon = ICON[kind];
  return (
    <div
      draggable
      onDragStart={(event) => {
        const absolute = new URL(file.downloadHref, window.location.href).toString();
        // Chrome : déposée sur le bureau ou dans un dossier, la pièce jointe s'y télécharge.
        event.dataTransfer.setData("DownloadURL", `${typeOf(file.name, file.type)}:${file.name.replace(/:/g, "_")}:${absolute}`);
        event.dataTransfer.setData("text/uri-list", absolute);
        if (drag) event.dataTransfer.setData(RELAIS_FILE_DRAG, JSON.stringify(drag));
        event.dataTransfer.effectAllowed = "copy";
      }}
      className="group inline-flex max-w-full items-center gap-2 rounded-xl border border-slate-200 bg-white py-1.5 pl-1.5 pr-1.5 text-[13px] shadow-sm transition hover:border-slate-300 hover:shadow dark:border-slate-700 dark:bg-slate-900"
    >
      <button type="button" onClick={() => onOpen(file)} className="flex min-w-0 items-center gap-2 text-left" title={`Ouvrir ${file.name}`}>
        <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-lg", TINT[kind])}>
          <Icon className="h-4 w-4" />
        </span>
        <span className="min-w-0">
          <span className="block max-w-56 truncate font-medium text-slate-800 group-hover:text-blue-700 dark:text-slate-100">{file.name}</span>
          <span className="block text-[11px] text-slate-400">
            {kind === "other" || kind === "archive" || kind === "sheet" ? "Télécharger" : "Aperçu"}
            {file.size ? ` · ${formatSize(file.size)}` : ""}
          </span>
        </span>
      </button>
      <a
        href={file.downloadHref}
        download={file.name}
        title="Télécharger"
        onClick={(event) => event.stopPropagation()}
        className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
      >
        <Download className="h-3.5 w-3.5" />
      </a>
      {onRemove ? (
        <button type="button" onClick={onRemove} title="Retirer" className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40">
          <X className="h-3.5 w-3.5" />
        </button>
      ) : null}
    </div>
  );
}

/** Un fichier en cours d'envoi vers le serveur. */
export function UploadingChip({ name }: { name: string }) {
  return (
    <div className="inline-flex items-center gap-2 rounded-xl border border-dashed border-slate-300 py-1.5 pl-2 pr-3 text-[13px] text-slate-500 dark:border-slate-700">
      <Loader2 className="h-4 w-4 animate-spin" />
      <span className="max-w-56 truncate">{name}</span>
    </div>
  );
}

/** L'aperçu d'une pièce jointe, dans la page : PDF, image, texte, son, vidéo. */
export function FilePreview({ file, onClose }: { file: FileView | null; onClose: () => void }) {
  const kind = file ? kindOf(file.name, file.type) : "other";
  return (
    <Dialog open={Boolean(file)} onOpenChange={(value) => !value && onClose()}>
      <DialogContent className="flex h-[92vh] max-w-6xl flex-col gap-3 p-4 sm:max-w-6xl">
        {file ? (
          <>
            <DialogHeader className="pr-10">
              <DialogTitle className="flex flex-wrap items-center gap-2 text-[15px]">
                <Paperclip className="h-4 w-4 shrink-0 text-slate-400" />
                <span className="min-w-0 flex-1 truncate">{file.name}</span>
                {file.size ? <span className="text-[12px] font-normal text-slate-400">{formatSize(file.size)}</span> : null}
                <a href={file.href} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-[12px] font-normal hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-900">
                  <ExternalLink className="h-3.5 w-3.5" /> Ouvrir dans un onglet
                </a>
                <a href={file.downloadHref} download={file.name} className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 py-1 text-[12px] font-normal text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900">
                  <Download className="h-3.5 w-3.5" /> Télécharger
                </a>
              </DialogTitle>
            </DialogHeader>
            <div className="relative min-h-0 flex-1 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900">
              {kind === "pdf" || kind === "text" ? (
                <iframe key={file.href} src={file.href} title={file.name} className="h-full w-full bg-white" />
              ) : kind === "image" ? (
                <div className="grid h-full w-full place-items-center overflow-auto p-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={file.href} alt={file.name} className="max-h-full max-w-full object-contain shadow" />
                </div>
              ) : kind === "audio" ? (
                <div className="grid h-full place-items-center">
                  <audio src={file.href} controls />
                </div>
              ) : kind === "video" ? (
                <video src={file.href} controls className="h-full w-full bg-black" />
              ) : (
                <div className="grid h-full place-items-center p-6 text-center text-[13px] text-slate-500">
                  <div>
                    <p>Pas d&apos;aperçu pour ce type de fichier dans le navigateur.</p>
                    <a href={file.downloadHref} download={file.name} className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-white dark:bg-slate-100 dark:text-slate-900">
                      <Download className="h-4 w-4" /> Télécharger {file.name}
                    </a>
                  </div>
                </div>
              )}
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function hasFiles(event: React.DragEvent | DragEvent) {
  const types = Array.from(event.dataTransfer?.types ?? []);
  return types.includes("Files") || types.includes(RELAIS_FILE_DRAG);
}

/**
 * Une zone où l'on dépose des fichiers (de l'ordinateur, ou une pièce jointe
 * d'un mail ouvert). Le texte glissé dans l'éditeur reste du texte.
 */
export function useFileDrop(onDrop: (files: File[], received: RelaisFileDrag[]) => void) {
  const [over, setOver] = useState(false);
  const depth = useRef(0);
  const bind = {
    onDragEnterCapture: (event: React.DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      depth.current += 1;
      setOver(true);
    },
    onDragOverCapture: (event: React.DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
    },
    onDragLeaveCapture: (event: React.DragEvent) => {
      if (!hasFiles(event)) return;
      depth.current = Math.max(0, depth.current - 1);
      if (!depth.current) setOver(false);
    },
    onDropCapture: (event: React.DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      event.stopPropagation();
      depth.current = 0;
      setOver(false);
      const raw = event.dataTransfer.getData(RELAIS_FILE_DRAG);
      let received: RelaisFileDrag[] = [];
      if (raw) {
        try {
          received = [JSON.parse(raw) as RelaisFileDrag];
        } catch {
          received = [];
        }
      }
      onDrop(received.length ? [] : Array.from(event.dataTransfer.files), received);
    },
  };
  return { over, bind };
}

/** Le voile « Dépose tes fichiers » posé sur une zone pendant un glisser. */
export function DropOverlay({ show, label = "Dépose tes fichiers ici" }: { show: boolean; label?: string }) {
  if (!show) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-40 grid place-items-center rounded-[inherit] border-2 border-dashed border-blue-400 bg-blue-50/85 text-[14px] font-medium text-blue-700 backdrop-blur-[1px] dark:bg-blue-950/70 dark:text-blue-200">
      <span className="inline-flex items-center gap-2">
        <Upload className="h-5 w-5" /> {label}
      </span>
    </div>
  );
}

/**
 * Sur une page qui accepte des fichiers, un fichier lâché à côté de la zone ne
 * doit pas ouvrir le PDF à la place de la page (et faire perdre le brouillon).
 */
export function useNoNavigateOnDrop() {
  useEffect(() => {
    const stop = (event: DragEvent) => {
      if (hasFiles(event)) event.preventDefault();
    };
    window.addEventListener("dragover", stop);
    window.addEventListener("drop", stop);
    return () => {
      window.removeEventListener("dragover", stop);
      window.removeEventListener("drop", stop);
    };
  }, []);
}

/** L'adresse d'un fichier joint à un mail qu'on écrit (déjà envoyé au serveur). */
export function storedView(file: { filename: string; stored: string; size: number; contentType?: string }): FileView {
  const query = `stored=${encodeURIComponent(file.stored)}&name=${encodeURIComponent(file.filename)}${file.contentType ? `&type=${encodeURIComponent(file.contentType)}` : ""}`;
  return {
    key: file.stored,
    name: file.filename,
    size: file.size,
    type: file.contentType,
    href: `/api/relais/upload?${query}`,
    downloadHref: `/api/relais/upload?${query}&download=1`,
  };
}

/** L'adresse d'une pièce jointe d'un mail reçu. */
export function receivedView(accountId: string, messageId: string, file: { filename: string; size: number; contentType?: string; index?: number }, position: number): FileView {
  const index = file.index ?? position;
  const query = `account=${encodeURIComponent(accountId)}&id=${encodeURIComponent(messageId)}&i=${index}`;
  return {
    key: `${messageId}-${index}`,
    name: file.filename,
    size: file.size,
    type: file.contentType,
    href: `/api/relais/attachment?${query}`,
    downloadHref: `/api/relais/attachment?${query}&download=1`,
  };
}
