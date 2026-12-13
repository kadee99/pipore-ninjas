"use client";
import { useId, useState } from "react";
import { productUrl, retailers, type CaseInput } from "@/shared/contract";
import type { Estimate, Replay } from "./api";
import { liveOffText, pkt } from "./format";
import type { Mode } from "./desk";

type Props = {
  mode: Mode;
  onMode: (m: Mode) => void;
  estimate: Estimate | null | undefined;
  replays: Replay[] | undefined;
  disabled: boolean;
  onSubmit: (input: CaseInput) => void;
};

export function CheckForm({ mode, onMode, estimate, replays, disabled, onSubmit }: Props) {
  const liveEnabled = !!estimate?.liveEnabled;
  return (
    <div className="check">
      {liveEnabled && (
        <div className="switch" role="radiogroup" aria-label="Check type">
          <button type="button" role="radio" aria-checked={mode === "live"} onClick={() => onMode("live")} disabled={disabled}>
            Live check
          </button>
          <button type="button" role="radio" aria-checked={mode === "replay"} onClick={() => onMode("replay")} disabled={disabled}>
            Example
          </button>
        </div>
      )}
      {mode === "live" && liveEnabled && estimate ? (
        <LiveForm estimate={estimate} disabled={disabled} onSubmit={onSubmit} />
      ) : (
        <ExampleForm replays={replays} estimate={estimate} disabled={disabled} onSubmit={onSubmit} />
      )}
    </div>
  );
}

function ExampleForm({
  replays,
  estimate,
  disabled,
  onSubmit,
}: {
  replays: Replay[] | undefined;
  estimate: Estimate | null | undefined;
  disabled: boolean;
  onSubmit: (input: CaseInput) => void;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const list = replays ?? [];
  const current = list.find((r) => r.id === picked) ?? list[0];
  return (
    <div className="example">
      {list.length > 1 && (
        <div
          className="tickets"
          role="radiogroup"
          aria-label="Example case"
          onKeyDown={(e) => {
            const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
            if (!step || !current) return;
            e.preventDefault();
            const next = list[(list.indexOf(current) + step + list.length) % list.length];
            setPicked(next.id);
            (e.currentTarget.querySelector(`[data-id="${next.id}"]`) as HTMLElement | null)?.focus();
          }}
        >
          {list.map((r) => {
            const on = r.id === current?.id;
            const name = r.title.replace(/^TCL /, "").replace(/ \(recorded\)$/, "");
            return (
              <button
                key={r.id}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={r.title}
                tabIndex={on ? 0 : -1}
                data-id={r.id}
                className="ticket"
                data-kind={r.provenance}
                disabled={disabled}
                onClick={() => setPicked(r.id)}
              >
                <span className="ticket-k">
                  {r.provenance === "recorded" && r.capturedAt ? `Recorded ${pkt(r.capturedAt)}` : "Saved example"}
                </span>
                <span className="ticket-v">{name}</span>
                <span className="ticket-n">
                  {r.provenance === "recorded" ? "Real Olostep run, replayed. No new credits." : "Saved observations. No Olostep calls."}
                </span>
              </button>
            );
          })}
        </div>
      )}
      <button
        type="button"
        className="primary"
        disabled={disabled || !current}
        onClick={() => current && onSubmit({ mode: "replay", replayId: current.id })}
      >
        {disabled ? "Checking…" : current ? `Run the example: ${current.title}` : replays === undefined ? "Loading example…" : "No example available"}
      </button>
      <p className="hint">
        {current?.provenance === "recorded"
          ? "A recorded live run, replayed with its original sources. No new Olostep calls."
          : "Saved observations of four public listings. No Olostep calls, no credits."}
      </p>
      {liveOffText(estimate) && (
        <p className="hint quiet" data-reason={estimate?.code ?? "unknown"}>
          {liveOffText(estimate)}
        </p>
      )}
    </div>
  );
}

function LiveForm({ estimate, disabled, onSubmit }: { estimate: Estimate; disabled: boolean; onSubmit: (input: CaseInput) => void }) {
  const [store, setStore] = useState("");
  const [competitor, setCompetitor] = useState("");
  const [touched, setTouched] = useState({ store: false, competitor: false });
  const storeOk = productUrl(store.trim(), true);
  const compOk = productUrl(competitor.trim());
  const same = !!storeOk && storeOk === compOk;
  const valid = !!storeOk && !!compOk && !same;

  const storeMsg = touched.store && store && !storeOk ? "Use a Lahore Centre product link, like https://www.lahorecentre.com/products/…" : null;
  const compMsg =
    touched.competitor && competitor && !compOk
      ? "This site is not supported yet. Ask for a product link from one of the retailers below."
      : same
        ? "Both links point to the same page."
        : null;

  return (
    <form
      className="live"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && !disabled) onSubmit({ mode: "live", storeUrl: storeOk, competitorUrl: compOk });
      }}
    >
      <UrlField
        label="Our listing (Lahore Centre)"
        value={store}
        onChange={setStore}
        onBlur={() => setTouched((t) => ({ ...t, store: true }))}
        host={storeOk ? "lahorecentre.com" : null}
        message={storeMsg}
        placeholder="https://www.lahorecentre.com/products/…"
        disabled={disabled}
      />
      <UrlField
        label="Customer's link"
        value={competitor}
        onChange={setCompetitor}
        onBlur={() => setTouched((t) => ({ ...t, competitor: true }))}
        host={compOk ? new URL(compOk).hostname.replace(/^www\./, "") : null}
        message={compMsg}
        placeholder="https://urbanelectronics.pk/product/…"
        disabled={disabled}
      />
      <details className="sites">
        <summary>Supported retailers</summary>
        <p>{retailers.join(", ")}</p>
      </details>
      <div className="submit-row">
        <button type="submit" className="primary" disabled={!valid || disabled}>
          {disabled ? "Checking…" : "Check this claim"}
        </button>
        <p className="cost">
          Uses up to <strong>{estimate.maxCredits} Olostep credits</strong>. Nothing is charged if the links are rejected.
        </p>
      </div>
    </form>
  );
}

function UrlField(p: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onBlur: () => void;
  host: string | null;
  message: string | null;
  placeholder: string;
  disabled: boolean;
}) {
  const id = useId();
  const canPaste = typeof navigator !== "undefined" && !!navigator.clipboard?.readText;
  return (
    <div className="field url" data-invalid={!!p.message || undefined}>
      <label htmlFor={id}>{p.label}</label>
      <div className="url-box">
        <input
          id={id}
          type="url"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          value={p.value}
          placeholder={p.placeholder}
          disabled={p.disabled}
          aria-invalid={!!p.message}
          aria-describedby={p.message ? id + "-msg" : undefined}
          onChange={(e) => p.onChange(e.target.value)}
          onBlur={p.onBlur}
        />
        {p.host && <span className="host">{p.host}</span>}
        {canPaste && !p.value && (
          <button
            type="button"
            className="ghost"
            disabled={p.disabled}
            onClick={async () => {
              try {
                p.onChange((await navigator.clipboard.readText()).trim());
                p.onBlur();
              } catch {
                /* permission refused: typing still works */
              }
            }}
          >
            Paste
          </button>
        )}
        {p.value && (
          <button type="button" className="ghost" disabled={p.disabled} onClick={() => p.onChange("")} aria-label={"Clear " + p.label}>
            Clear
          </button>
        )}
      </div>
      {p.message && (
        <p className="field-msg" id={id + "-msg"}>
          {p.message}
        </p>
      )}
    </div>
  );
}
