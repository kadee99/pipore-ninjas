"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { compare, report, stockLabel, action, type Listing, type Pair } from "@/shared/market";
import { pkr, pkt } from "@/components/format";
import { Logo } from "@/components/logo";
import s from "./board.module.css";

/* A showroom price board. One row per exact-model comparison, aligned rupee columns, and a
   price-tag panel for the selected row that keeps both prices, stock, the observed difference
   and the next action in one view. Observed differences are never shown as approved offers. */

const SELLERS: Record<string, string> = {
  "lahorecentre.com": "Lahore Centre",
  "shandaarbuy.pk": "ShandaarBuy",
  "urbanelectronics.pk": "Urban Electronics",
  "ledmart.pk": "LED Mart",
  "shophive.com": "Shophive",
  "gulfelectronics.pk": "Gulf Electronics",
  "rafielectronics.com.pk": "Rafi Electronics",
  "futureelectronics.pk": "Future Electronics",
  "fineservicesstore.com": "Fine Services Store",
  "lahoreelectronics.pk": "Lahore Electronics",
};
const seller = (site: string) => SELLERS[site] ?? site;
const when = (o: Listing) => (o.at.length === 10 ? "12 Dec 2026" : pkt(o.at));
const key = (p: Pair) => p.rival.model + "@" + p.rival.site;
const inches = (model: string) => parseInt(model, 10);
const amount = (n: number) => n.toLocaleString("en-PK");
type Filter = "All" | "Retailer lower" | "In stock" | "Equal prices" | "Our price lower";
const FILTERS: [Filter, string][] = [
  ["All", "All"],
  ["Retailer lower", "Retailer lower"],
  ["In stock", "Retailer in stock"],
  ["Equal prices", "Equal"],
  ["Our price lower", "Ours lower"],
];
const verdict = (p: Pair) => (p.gap > 0 ? "Retailer lower" : p.gap < 0 ? "Our price lower" : "Equal prices");

/* Later public observations, kept beside (never merged into) the recording they follow. */
const LATER: Record<string, { at: string; text: string; href: string; then: string }> = {
  "98C7K@ledmart.pk": {
    at: "13 Dec, 02:17 PKT",
    text: "Same page, same Rs 1,140,000, now “Currently Out of Stock”. The recording above still shows stock unknown.",
    href: "https://github.com/kadee99/pipore-ninjas/issues/1#issuecomment-7660201535",
    then: "this offer cannot be matched. Confirm with a fresh read first.",
  },
};

/** What no saved reading can confirm, so a manager checks it before any review. */
function open_checks({ home, rival }: Pair) {
  return [
    !(rival.stock === "in_stock" || rival.stock === "out_of_stock") && "their stock",
    !(home.stock === "in_stock" || home.stock === "out_of_stock") && "our stock",
    "exact variant",
    "dealer authorization",
    "cash and promotion terms",
  ].filter(Boolean) as string[];
}
const RESEARCH: Record<string, string> = {
  "85C8L": "https://github.com/kadee99/pipore-ninjas/issues/1#issuecomment-7656689527",
  "98C7K": "https://github.com/kadee99/pipore-ninjas/pull/9",
  "55P7L": "https://github.com/kadee99/pipore-ninjas/pull/8",
};

/** Numbers that roll up once when they change; instant with reduced motion. */
function Count({ n }: { n: number }) {
  const [v, setV] = useState(n);
  const from = useRef(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setV(n);
      from.current = n;
      return;
    }
    const a = from.current,
      t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 700);
      setV(Math.round(a + (n - a) * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = n;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [n]);
  return <>{v}</>;
}

function External() {
  return (
    <svg aria-hidden="true" className={s.ext} width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 12 12 4M5.5 4H12v6.5" />
    </svg>
  );
}

/** Stock as a shape and a word, so it reads without colour. */
function Stock({ o }: { o: Listing }) {
  const v = o.stock ?? "unknown";
  return (
    <span className={s.stock} data-stock={v}>
      <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12">
        {v === "in_stock" && <circle cx="6" cy="6" r="5" fill="currentColor" />}
        {v === "out_of_stock" && <path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />}
        {v === "unknown" && <circle cx="6" cy="6" r="4.6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeDasharray="2.2 1.8" />}
        {(v === "limited" || v === "call_to_confirm") && <path d="M6 1 11 10H1z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />}
      </svg>
      {stockLabel(o)}
    </span>
  );
}

/** Difference cell: who is lower, by how much, and a bar scaled to the share of our price. */
function Delta({ p }: { p: Pair }) {
  const share = Math.min(1, Math.abs(p.gap) / p.home.price / 0.1);
  return (
    <span className={s.delta} data-dir={p.gap > 0 ? "lower" : p.gap < 0 ? "higher" : "equal"}>
      <span className={s.deltaNum}>{p.gap === 0 ? "Equal" : "Rs " + amount(Math.abs(p.gap))}</span>
      <span className={s.deltaWord}>{p.gap > 0 ? "lower there" : p.gap < 0 ? "ours lower" : "same price"}</span>
      <span className={s.track} aria-hidden="true">
        <span style={{ width: Math.max(p.gap ? 6 : 0, share * 100) + "%" }} />
      </span>
    </span>
  );
}

function Tag({ o, role, top }: { o: Listing & { price: number }; role: "ours" | "theirs"; top: number }) {
  return (
    <div className={s.tag} data-role={role}>
      <div className={s.tagHead}>
        <span>{role === "ours" ? "Our listing" : "Their listing"}</span>
        <a href={o.url} target="_blank" rel="noreferrer" aria-label={`Open ${seller(o.site)} listing for ${o.model} in a new tab`}>
          {seller(o.site)} <External />
        </a>
      </div>
      <div className={s.tagPrice}>
        <span className={s.rs}>Rs</span>
        {amount(o.price)}
      </div>
      <span className={s.meter} aria-hidden="true">
        <span style={{ width: (100 * o.price) / top + "%" }} />
      </span>
      <div className={s.tagFoot}>
        <Stock o={o} />
        <span>Checked {when(o)}</span>
      </div>
    </div>
  );
}

function Detail({
  pair,
  local,
  onClose,
  closeRef,
}: {
  pair: Pair;
  local: boolean;
  onClose: () => void;
  closeRef: React.RefObject<HTMLButtonElement | null>;
}) {
  const [copied, setCopied] = useState("");
  const { home, rival, gap } = pair;
  const top = Math.max(home.price, rival.price);
  const later = !local ? LATER[key(pair)] : undefined;
  const research = !local ? RESEARCH[home.model] : undefined;
  const brief = [
    "TCL " + home.model + " · " + (local ? "Imported report" : "Saved research"),
    ...[home, rival].map((o) => [seller(o.site), pkr(o.price), stockLabel(o), when(o), o.url].join(" · ")),
    verdict(pair) + " · " + pkr(Math.abs(gap)) + " observed difference",
    action(pair),
    "Not checked yet: " + open_checks(pair).join(", ") + ".",
    "No adjustment approved.",
  ].join("\n");
  return (
    <aside className={s.detail} aria-label="Selected comparison">
      <div className={s.detailTop}>
        <button ref={closeRef} type="button" className={s.back} onClick={onClose}>
          <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M10 3 5 8l5 5" />
          </svg>
          Back to list
        </button>
        <span className={s.detailSrc}>{local ? "Imported report" : "Saved research"} · historical</span>
      </div>
      <h2 id="sel-title" className={s.model}>
        <span className={s.modelBrand}>TCL</span>
        <span className={s.modelCode}>{home.model}</span>
        <span className={s.modelSize}>{inches(home.model)}″</span>
      </h2>
      <div className={s.gapBlock} data-dir={gap > 0 ? "lower" : gap < 0 ? "higher" : "equal"}>
        <span className={s.gapLabel}>Observed difference</span>
        <span className={s.gapNum}>{gap === 0 ? "None" : pkr(Math.abs(gap))}</span>
        <span className={s.gapWhy}>
          {verdict(pair)}
          {gap !== 0 && <> · {((100 * Math.abs(gap)) / home.price).toFixed(1)}% of our price</>}
        </span>
        <span className={s.noAdj}>No adjustment approved</span>
      </div>
      <div className={s.tags}>
        <Tag o={home} role="ours" top={top} />
        <Tag o={rival} role="theirs" top={top} />
      </div>
      <div className={s.next}>
        <h3>Next step</h3>
        <p>{action(pair)}</p>
      </div>
      <p className={s.checks}>
        <b>Not checked yet:</b> {open_checks(pair).join(", ")}.
      </p>
      {later && (
        <div className={s.later}>
          <b>
            Later observation · {later.at}{" "}
            <a href={later.href} target="_blank" rel="noreferrer">
              Follow-up <External />
            </a>
          </b>
          <p>{later.text}</p>
          <p className={s.then}>
            <b>If it holds:</b> {later.then}
          </p>
        </div>
      )}
      <div className={s.actions}>
        <button
          type="button"
          className={s.copy}
          data-magnet=""
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(brief);
              setCopied("Copied for the manager");
            } catch {
              setCopied("Select the text below");
            }
          }}
        >
          Copy for manager
        </button>
        {research && (
          <a className={s.research} href={research} target="_blank" rel="noreferrer">
            Original research <External />
          </a>
        )}
      </div>
      <span role="status" className={s.copied}>
        {copied}
      </span>
      {copied.startsWith("Select") && <textarea className={s.brief} readOnly value={brief} onFocus={(e) => e.target.select()} />}
    </aside>
  );
}

export default function Board({ samples }: { samples: Listing[] }) {
  const [files, setFiles] = useState<Listing[] | null>(null);
  const [q, query] = useState("");
  const [filter, select] = useState<Filter>("All");
  const [id, pick] = useState("");
  const [open, setOpen] = useState(false); // detail sheet on narrow screens
  const [view, setView] = useState<"pairs" | "listings">("pairs");
  const [error, message] = useState("");
  const [busy, wait] = useState(false);
  const rowRefs = useRef(new Map<string, HTMLButtonElement>());
  const closeRef = useRef<HTMLButtonElement>(null);
  // Where the list stood when the sheet opened. Locking the page can nudge the scroll under
  // the sheet in some browsers, so the list is put back exactly before focus returns to the row.
  const held = useRef(0);
  const { pairs, conflicts, all } = useMemo(() => compare(files ?? samples), [files, samples]);
  const needle = q.trim().toLowerCase();
  const matches = (p: Pair) =>
    (p.home.model + " " + p.rival.site + " " + seller(p.rival.site)).toLowerCase().includes(needle) &&
    (filter === "All" || filter === verdict(p) || (filter === "In stock" && p.rival.stock === "in_stock"));
  // One TV, several offers: rows are grouped under their model, biggest observed gap first.
  const groups = useMemo(() => {
    const m = new Map<string, Pair[]>();
    for (const p of pairs.filter(matches)) m.set(p.home.model, [...(m.get(p.home.model) ?? []), p]);
    return [...m.entries()];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pairs, needle, filter]);
  const shown = groups.flatMap(([, list]) => list);
  const active = shown.find((p) => key(p) === id) ?? shown[0];
  const lower = pairs.filter((p) => p.gap > 0);
  const listings = all.filter((o) => (o.model + " " + o.site + " " + seller(o.site)).toLowerCase().includes(needle));

  function reset() {
    query("");
    select("All");
    pick("");
    setOpen(false);
  }
  const choose = useCallback((p: Pair, openSheet: boolean) => {
    pick(key(p));
    if (openSheet) {
      held.current = window.scrollY;
      setOpen(true);
    }
  }, []);
  const close = useCallback(() => {
    setOpen(false);
    requestAnimationFrame(() => {
      window.scrollTo({ top: held.current, behavior: "instant" });
      if (active) rowRefs.current.get(key(active))?.focus({ preventScroll: true });
    });
  }, [active]);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    document.documentElement.dataset.sheet = "open";
    return () => {
      window.removeEventListener("keydown", onKey);
      delete document.documentElement.dataset.sheet;
    };
  }, [open, close]);

  function onRowsKey(e: React.KeyboardEvent) {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp" && e.key !== "Home" && e.key !== "End") return;
    if (!shown.length) return;
    e.preventDefault();
    const i = Math.max(0, shown.findIndex((p) => key(p) === key(active!)));
    const j = e.key === "Home" ? 0 : e.key === "End" ? shown.length - 1 : Math.min(shown.length - 1, Math.max(0, i + (e.key === "ArrowDown" ? 1 : -1)));
    const next = shown[j];
    pick(key(next));
    rowRefs.current.get(key(next))?.focus();
  }

  async function load(list: File[]) {
    if (!list.length) return;
    wait(true);
    message("");
    try {
      if (list.length > 2 || list.some((f) => f.size > 8_000_000)) throw Error();
      const data = (await Promise.all(list.map(async (f) => report.parse(JSON.parse(await f.text())).offers))).flat();
      setFiles(data);
      reset();
      setView("pairs");
    } catch {
      message("Choose one or two original market JSON reports under 8 MB each. The previous view is unchanged.");
    } finally {
      wait(false);
    }
  }

  const narrow = () => window.matchMedia("(max-width: 959px)").matches;

  return (
    <div className={s.app} data-open={open || undefined}>
      <p className={s.banner} data-local={files ? "" : undefined}>
        {files
          ? "Local reports · this tab only, cleared on refresh · historical prices · no live check"
          : "Saved Olostep research · 12 Dec 2026 · historical prices · no live check"}
      </p>
      <header className={s.bar}>
        <a href="/" className={s.brand}>
          <Logo className="mark" />
          MatchKaro
        </a>
        <nav className={s.nav} aria-label="Sections">
          <a href="/">Sales desk</a>
          <a href="/market" aria-current="page">
            Market intelligence
          </a>
        </nav>
        <div className={s.tools}>
          {files && (
            <button
              type="button"
              className={s.ghost}
              disabled={busy}
              onClick={() => {
                setFiles(null);
                message("");
                reset();
              }}
            >
              Clear reports
            </button>
          )}
          <label className={s.load} data-busy={busy || undefined} data-magnet="">
            {busy ? "Reading…" : "Open reports"}
            <input
              className="sr-only"
              aria-label="Open reports"
              type="file"
              accept=".json,application/json"
              multiple
              disabled={busy}
              onChange={(e) => {
                const list = Array.from(e.target.files ?? []);
                e.target.value = "";
                void load(list);
              }}
            />
          </label>
        </div>
      </header>

      <main className={s.main}>
        <h1 className="sr-only">Market intelligence</h1>
        <div className={s.strip}>
          <dl className={s.counts}>
            {(
              [
                [all.length, "listings"],
                [pairs.length, "comparisons"],
                [lower.length, "retailer lower"],
                [lower.filter((p) => p.rival.stock === "in_stock").length, "lower & in stock"],
              ] as const
            ).map(([n, t]) => (
              <div key={t}>
                <dt>{t}</dt>
                <dd>
                  <Count n={n} />
                </dd>
              </div>
            ))}
          </dl>
          <div className={s.controls}>
            <input
              type="search"
              className={s.search}
              placeholder="Model or retailer"
              aria-label="Search model or retailer"
              value={q}
              onChange={(e) => query(e.target.value)}
            />
            <div className={s.segs} role="group" aria-label="View">
              <button type="button" aria-pressed={view === "pairs"} onClick={() => setView("pairs")}>
                Comparisons
              </button>
              <button type="button" aria-pressed={view === "listings"} onClick={() => setView("listings")}>
                All listings
              </button>
            </div>
          </div>
        </div>
        {error && (
          <p role="alert" className={s.alert}>
            {error}
          </p>
        )}
        {conflicts > 0 && (
          <p role="status" className={s.note}>
            {conflicts} seller and model {conflicts === 1 ? "combination" : "combinations"} left out because the readings disagree on price.
          </p>
        )}

        <div className={s.split}>
          {view === "pairs" ? (
            <section className={s.board} aria-label="Comparisons">
              <div className={s.filters} role="group" aria-label="Filter comparisons">
                {FILTERS.map(([v, t]) => (
                  <button key={v} type="button" aria-pressed={filter === v} onClick={() => select(v)}>
                    {t}
                  </button>
                ))}
                <span className={s.count} aria-live="polite">
                  {shown.length} of {pairs.length} comparisons
                </span>
              </div>
              <div className={s.scroll}>
                <table className={s.table}>
                  <thead>
                    <tr>
                      <th scope="col">
                        <span className="sr-only">Model</span>
                      </th>
                      <th scope="col">Retailer</th>
                      <th scope="col" className={s.num}>
                        Ours
                      </th>
                      <th scope="col" className={s.num}>
                        Theirs
                      </th>
                      <th scope="col">Difference</th>
                      <th scope="col">Their stock</th>
                    </tr>
                  </thead>
                  {groups.map(([model, list]) => {
                    const lowest = list.filter((p) => p.gap > 0).length;
                    return (
                      <tbody key={model} onKeyDown={onRowsKey} className={s.group}>
                        <tr className={s.groupHead}>
                          <th scope="rowgroup" colSpan={6}>
                            <div className={s.groupBar}>
                              <span className={s.groupModel}>{model}</span>
                              <span className={s.size}>{inches(model)}″</span>
                              <span className={s.groupOurs}>
                                Ours <b>Rs {amount(list[0].home.price)}</b>
                              </span>
                              <span className={s.groupCount}>
                                {list.length} {list.length === 1 ? "offer" : "offers"}
                                {lowest ? `, ${lowest} lower` : ""}
                              </span>
                            </div>
                          </th>
                        </tr>
                        {list.map((p) => {
                          const r = shown.indexOf(p);
                          const on = !!active && key(p) === key(active);
                          return (
                            <tr key={key(p)} data-on={on || undefined} style={{ "--r": r } as React.CSSProperties}>
                              <td className={s.modelCell}>
                                <button
                                  type="button"
                                  ref={(el) => {
                                    if (el) rowRefs.current.set(key(p), el);
                                    else rowRefs.current.delete(key(p));
                                  }}
                                  aria-pressed={on}
                                  tabIndex={on || (!active && p === shown[0]) ? 0 : -1}
                                  aria-label={`${p.home.model} at ${seller(p.rival.site)}, ${verdict(p).toLowerCase()}${p.gap ? " by " + pkr(Math.abs(p.gap)) : ""}`}
                                  onClick={() => choose(p, narrow())}
                                >
                                  {p.home.model}
                                </button>
                              </td>
                              <td className={s.seller}>
                                {seller(p.rival.site)}
                                <small>{p.rival.site}</small>
                              </td>
                              <td className={s.num}>{amount(p.home.price)}</td>
                              <td className={s.num}>{amount(p.rival.price)}</td>
                              <td>
                                <Delta p={p} />
                              </td>
                              <td>
                                <Stock o={p.rival} />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    );
                  })}
                </table>
                {!shown.length && (
                  <p className={s.empty}>
                    {pairs.length ? "No matching comparisons." : "No exact pairs with consistent prices."}{" "}
                    <button type="button" onClick={reset}>
                      Clear filters
                    </button>
                  </p>
                )}
              </div>
            </section>
          ) : (
            <section className={s.board} aria-label="All source listings">
              <div className={s.filters}>
                <span className={s.count} aria-live="polite">
                  {listings.length} of {all.length} source listings · latest reading per page
                </span>
              </div>
              <div className={s.scroll}>
                <table className={s.table}>
                  <thead>
                    <tr>
                      <th scope="col">Model</th>
                      <th scope="col">Seller</th>
                      <th scope="col" className={s.num}>
                        Price
                      </th>
                      <th scope="col">Stock</th>
                      <th scope="col">Checked</th>
                    </tr>
                  </thead>
                  <tbody>
                    {listings.map((o) => (
                      <tr key={o.url}>
                        <td className={s.modelCell}>
                          <a href={o.url} target="_blank" rel="noreferrer">
                            {o.model} <External />
                          </a>
                        </td>
                        <td className={s.seller}>
                          {seller(o.site)}
                          <small>{o.site}</small>
                        </td>
                        <td className={s.num}>{o.price ? amount(o.price) : "Unknown"}</td>
                        <td>
                          <Stock o={o} />
                        </td>
                        <td className={s.when}>{when(o)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          <div className={s.panel} id="selection">
            {view === "pairs" && active ? (
              <Detail key={key(active) + active.rival.at + active.home.at} pair={active} local={!!files} onClose={close} closeRef={closeRef} />
            ) : (
              <aside className={s.detail} aria-label="Selected comparison">
                <p className={s.idle}>
                  {view === "listings" ? "Every reading the comparisons are built from. Open a source to check it." : "Pick a comparison to see both price tags."}
                </p>
              </aside>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
