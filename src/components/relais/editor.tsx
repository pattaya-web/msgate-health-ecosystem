"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const TOOLS: { cmd: string; label: string; title: string }[] = [
  { cmd: "bold", label: "G", title: "Gras" },
  { cmd: "italic", label: "I", title: "Italique" },
  { cmd: "underline", label: "S", title: "Souligné" },
  { cmd: "insertUnorderedList", label: "•", title: "Liste à puces" },
  { cmd: "insertOrderedList", label: "1.", title: "Liste numérotée" },
];

/**
 * Un éditeur de mail tout simple : gras, italique, listes, liens, et les
 * variables à poser d'un clic.
 *
 * `document.execCommand` est déprécié mais reste le seul moyen court d'avoir
 * une zone riche sans embarquer un éditeur complet, et tous les navigateurs
 * le tiennent encore. Le HTML produit est celui qu'on envoie.
 */
export function RelaisEditor({
  value,
  onChange,
  placeholder,
  variables,
  minHeight = 260,
}: {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  variables?: readonly string[];
  minHeight?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  // On ne réécrit le DOM que si la valeur vient d'ailleurs, sinon le curseur saute.
  useEffect(() => {
    if (ref.current && ref.current.innerHTML !== value) ref.current.innerHTML = value || "";
  }, [value]);

  const run = (cmd: string, arg?: string) => {
    ref.current?.focus();
    document.execCommand(cmd, false, arg);
    onChange(ref.current?.innerHTML ?? "");
  };

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white focus-within:border-slate-400 dark:border-slate-700 dark:bg-slate-950">
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-100 bg-slate-50/70 px-2 py-1.5 dark:border-slate-800 dark:bg-slate-900/60">
        {TOOLS.map((tool) => (
          <button
            key={tool.cmd}
            type="button"
            title={tool.title}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => run(tool.cmd)}
            className="h-7 min-w-7 rounded-md px-1.5 text-[13px] text-slate-700 hover:bg-slate-200/70 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {tool.label}
          </button>
        ))}
        <button
          type="button"
          title="Lien"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            const url = window.prompt("Adresse du lien :", "https://");
            if (url) run("createLink", url);
          }}
          className="h-7 rounded-md px-2 text-[13px] text-slate-700 hover:bg-slate-200/70 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          Lien
        </button>
        <button
          type="button"
          title="Enlever la mise en forme"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => run("removeFormat")}
          className="h-7 rounded-md px-2 text-[13px] text-slate-500 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-800"
        >
          Nettoyer
        </button>

        {variables?.length ? (
          <div className="ml-auto flex flex-wrap items-center gap-1">
            <span className="text-[11px] text-slate-400">Insérer :</span>
            {variables.map((variable) => (
              <button
                key={variable}
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => run("insertText", `{{${variable}}}`)}
                className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                {variable}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        data-placeholder={placeholder}
        onInput={(event) => onChange((event.target as HTMLDivElement).innerHTML)}
        onBlur={(event) => onChange((event.target as HTMLDivElement).innerHTML)}
        onPaste={(event) => {
          // Coller depuis un traitement de texte traîne des styles énormes : on garde le texte.
          event.preventDefault();
          document.execCommand("insertText", false, event.clipboardData.getData("text/plain"));
        }}
        className={cn(
          "relais-body overflow-y-auto px-4 py-3 text-sm leading-relaxed outline-none",
          "empty:before:text-slate-400 empty:before:content-[attr(data-placeholder)]",
        )}
        style={{ minHeight }}
      />
    </div>
  );
}
