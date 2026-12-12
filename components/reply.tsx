"use client";
import { useEffect, useMemo, useState } from "react";
import type { CaseResult } from "@/shared/contract";

type Lang = "en" | "ur";

// Drafts use only verified model codes. No prices, discounts or promises go to the customer
// before a manager decides, and no internal notes ever reach this text.
export function drafts(result: CaseResult): Record<Lang, string> {
  const d = result.modelDiff;
  const ours = d?.store ?? result.offers[0]?.modelNormalized.value ?? null;
  const theirs = d?.competitor ?? result.offers[1]?.modelNormalized.value ?? null;
  if (result.identity === "different" && ours && theirs)
    return {
      en: `The link you showed is the TCL ${theirs}, and the one in our showroom is the ${ours}. They are different models. Would you like us to check the ${ours} price for you, or show you the ${theirs} option?`,
      ur: `Aap ke link mein ${theirs} hai aur showroom wala ${ours} hai. Aap ${ours} ki price check karwana chahenge ya ${theirs} ka option dekhna chahenge?`,
    };
  if (result.identity === "same" && ours)
    return {
      en: `Thanks for showing us. It is the same ${ours}. Let me confirm their stock and seller details with my manager before we talk about the price.`,
      ur: `Shukriya. Yeh wohi ${ours} hai. Price ki baat karne se pehle main manager se unka stock aur seller confirm kar leta hoon.`,
    };
  return {
    en: "Could you share the full model code or the product link? I want to compare the exact same TV before we talk about the price.",
    ur: "Kya aap poora model code ya product link share kar sakte hain? Price se pehle main bilkul wohi TV compare karna chahta hoon.",
  };
}

export function Reply({ result }: { result: CaseResult }) {
  const base = useMemo(() => drafts(result), [result]);
  const [lang, setLang] = useState<Lang>("ur");
  const [text, setText] = useState(base);
  const [copied, setCopied] = useState(false);

  useEffect(() => setText(base), [base]);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 2200);
    return () => clearTimeout(t);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text[lang]);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="reply" aria-labelledby="reply-title">
      <div className="section-head" data-reveal="">
        <h2 id="reply-title" tabIndex={-1}>What to say to the customer</h2>
        <p>Edit freely, then copy. MatchKaro never sends messages, and drafts never include prices before a manager decides.</p>
      </div>
      <div className="tabs" role="tablist" aria-label="Reply language">
        {(["ur", "en"] as Lang[]).map((l) => (
          <button
            key={l}
            type="button"
            role="tab"
            id={"tab-" + l}
            aria-selected={lang === l}
            aria-controls="reply-panel"
            onClick={() => setLang(l)}
          >
            {l === "ur" ? "Roman Urdu" : "English"}
          </button>
        ))}
      </div>
      <div className="reply-box" role="tabpanel" id="reply-panel" aria-labelledby={"tab-" + lang}>
        <label htmlFor="reply-text" className="sr-only">
          Reply draft in {lang === "ur" ? "Roman Urdu" : "English"}
        </label>
        <textarea
          id="reply-text"
          lang={lang === "ur" ? "ur-Latn" : "en"}
          value={text[lang]}
          rows={4}
          onChange={(e) => setText((t) => ({ ...t, [lang]: e.target.value }))}
        />
        <div className="reply-actions">
          <button type="button" className="primary" onClick={copy}>
            {copied ? "Copied" : "Copy reply"}
          </button>
          {text[lang] !== base[lang] && (
            <button type="button" className="ghost" onClick={() => setText((t) => ({ ...t, [lang]: base[lang] }))}>
              Restore draft
            </button>
          )}
          <span className="sr-only" role="status">
            {copied ? "Reply copied to clipboard" : ""}
          </span>
        </div>
      </div>
    </section>
  );
}
