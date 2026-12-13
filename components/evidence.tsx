"use client";
import { useEffect, useRef, type ReactNode } from "react";
import type { CaseResult } from "@/shared/contract";
import { fieldLabel, pkt, toolText } from "./format";
import { MarkedCode } from "./olostep-read";

export function SourceButton({ ids, onOpen, what }: { ids: string[]; onOpen: (ids: string[]) => void; what: string }) {
  if (!ids.length) return null;
  return (
    <button type="button" className="source" onClick={() => onOpen(ids)}>
      Source<span className="sr-only"> for {what}</span>
    </button>
  );
}

type Fact = CaseResult["evidence"][number];
/** One quote per excerpt: several fields often rest on the same line of a page (the title gives the
    brand, model and size). Show the line once and list what it supports. */
function quotes(list: Fact[]) {
  const out = new Map<string, { ids: string[]; fields: string[]; excerpt: string; sourceUrl: string; capturedAt?: string | null; tool: Fact["tool"] }>();
  for (const e of list) {
    const k = [e.excerpt, e.sourceUrl, e.capturedAt ?? "", e.tool].join("\u0000");
    const q = out.get(k) ?? { ids: [], fields: [], excerpt: e.excerpt, sourceUrl: e.sourceUrl, capturedAt: e.capturedAt, tool: e.tool };
    q.ids.push(e.id);
    const f = fieldLabel(e.field);
    if (!q.fields.includes(f)) q.fields.push(f);
    out.set(k, q);
  }
  return [...out.values()];
}

/** In a quote, the two model codes carry the amber mark on the character that differs. */
function markCodes(text: string, diff: CaseResult["modelDiff"] | null): ReactNode {
  if (!diff || !diff.diffIndexes.length) return text;
  const codes = [diff.store, diff.competitor].filter(Boolean);
  const re = new RegExp("(" + codes.map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") + ")", "gi");
  return text.split(re).map((part, i) =>
    codes.some((c) => c.toLowerCase() === part.toLowerCase()) ? <MarkedCode key={i} code={part} marks={diff.diffIndexes} /> : part,
  );
}

type Props = { result: CaseResult | null; open: string[] | "all" | null; onClose: () => void; onShowAll: () => void };

export function EvidenceDrawer({ result, open, onClose, onShowAll }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const all = result?.evidence ?? [];
  const items = open === "all" || !open ? all : all.filter((e) => open.includes(e.id));
  const sellers = new Map(result?.offers.map((o) => [o.id, o.seller]) ?? []);
  const groups = new Map<string, typeof items>();
  for (const e of items) {
    const k = e.offerId ? sellers.get(e.offerId) ?? "Listing" : "Store policy";
    groups.set(k, [...(groups.get(k) ?? []), e]);
  }

  return (
    <dialog
      ref={ref}
      className="drawer"
      aria-labelledby="drawer-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose(); // click on the backdrop
      }}
    >
      <div className="drawer-inner">
        <header className="drawer-head">
          <h2 id="drawer-title">Evidence</h2>
          <button type="button" className="ghost" onClick={onClose} autoFocus>
            Close
          </button>
        </header>
        {result?.provenance === "illustrative" && (
          <p className="drawer-note">Example snapshots from saved page observations. Capture times were not recorded.</p>
        )}
        {items.length === 0 ? (
          <p className="drawer-note">No evidence was recorded for this item. Treat it as unverified.</p>
        ) : (
          [...groups.entries()].map(([seller, list]) => (
            <section key={seller} className="ev-group">
              <h3>{seller}</h3>
              <ul>
                {quotes(list).map((q) => (
                  <li key={q.ids.join(" ")} className="ev">
                    <p className="ev-field">{q.fields.join(" · ")}</p>
                    <blockquote>{markCodes(q.excerpt, result?.modelDiff ?? null)}</blockquote>
                    <p className="ev-meta">
                      {q.capturedAt ? `Captured ${pkt(q.capturedAt)}` : "Capture time not recorded"}. {toolText[q.tool]}.{" "}
                      <a href={q.sourceUrl} target="_blank" rel="noopener noreferrer">
                        Open source page<span className="sr-only"> (new tab)</span>
                      </a>
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
        {open !== "all" && all.length > items.length && (
          <button type="button" className="link" onClick={onShowAll}>
            Show all {all.length} facts
          </button>
        )}
      </div>
    </dialog>
  );
}
