"use client";

import { useMemo, useState } from "react";
import { MessageCircle, Search } from "lucide-react";
import { site } from "@/lib/config/site";
import { cx } from "./cx";
import { Eyebrow } from "./Eyebrow";
import type { FaqItem } from "./faq-data";

function highlight(text: string, query: string): React.ReactNode {
  if (!query) return text;
  const i = text.toLowerCase().indexOf(query.toLowerCase());
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + query.length)}</mark>
      {highlight(text.slice(i + query.length), query)}
    </>
  );
}

export function Faq({ items }: { items: Pick<FaqItem, "q" | "a">[] }) {
  const [query, setQuery] = useState("");
  const q = query.trim();
  const visible = useMemo(
    () => items.filter((f) => !q || `${f.q} ${f.a}`.toLowerCase().includes(q.toLowerCase())),
    [items, q]
  );

  return (
    <section className={cx("band")} id="faq">
      <div className={cx("wrap", "faq")}>
        <div className={cx("faqside")} data-reveal>
          <Eyebrow>FAQ</Eyebrow>
          <h2>
            Questions, <span>answered</span>
          </h2>
          <div className={cx("fsearch")}>
            <Search size={20} aria-hidden />
            <label className={cx("sr")} htmlFor="faq-search">
              Search questions
            </label>
            <input
              id="faq-search"
              type="search"
              placeholder="Search questions, e.g. fee, online"
              autoComplete="off"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className={cx("askcard")}>
            <b>Still have a question?</b>
            <p>Chat with our team on WhatsApp or call {site.phone}.</p>
            <a className={cx("btn")} href={site.whatsapp.askUrl} target="_blank" rel="noopener noreferrer">
              <MessageCircle size={20} aria-hidden />
              Ask a question
            </a>
          </div>
        </div>
        <div className={cx("flist")}>
          {visible.map((f) => (
            <details key={f.q} open={q ? true : undefined}>
              <summary>{highlight(f.q, q)}</summary>
              <p>{highlight(f.a, q)}</p>
            </details>
          ))}
          {visible.length === 0 && (
            <p className={cx("fnone")} style={{ display: "block" }}>
              No matching questions.{" "}
              <a href={site.whatsapp.askUrl} target="_blank" rel="noopener noreferrer">
                Ask us on WhatsApp
              </a>{" "}
              instead.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
