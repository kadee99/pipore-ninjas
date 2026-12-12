"use client";
import { useEffect, useRef } from "react";
import type { CaseResult } from "@/shared/contract";
import { fieldLabel, pkt, toolText } from "./format";

export function SourceButton({ ids, onOpen, what }: { ids: string[]; onOpen: (ids: string[]) => void; what: string }) {
  if (!ids.length) return null;
  return (
    <button type="button" className="source" onClick={() => onOpen(ids)}>
      Source<span className="sr-only"> for {what}</span>
    </button>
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
                {list.map((e) => (
                  <li key={e.id} className="ev">
                    <p className="ev-field">{fieldLabel(e.field)}</p>
                    <blockquote>{e.excerpt}</blockquote>
                    <p className="ev-meta">
                      {e.capturedAt ? `Captured ${pkt(e.capturedAt)}` : "Capture time not recorded"}. {toolText[e.tool]}.{" "}
                      <a href={e.sourceUrl} target="_blank" rel="noopener noreferrer">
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
