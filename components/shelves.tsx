"use client";

import { useEffect, useRef, useState } from "react";
import type { Book } from "@/content/books";

const CLOTH = ["#b3532f", "#3e5a40", "#2f5a66", "#8f7420", "#5b4a78", "#7c3b3b", "#31507a", "#6b5a2e"];
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

interface Row { key: string; title: string; books: Book[] }

/** Books as spines. Ones with notes are bound in color and open below their shelf. */
export function Shelves({ shelves }: { shelves: Row[] }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <div className="mt-12 grid grid-cols-1 gap-x-16 gap-y-14 lg:grid-cols-2">
      {shelves.map((s) => <Shelf key={s.key} row={s} open={open} pick={(b) => setOpen(open === b ? null : b)} />)}
    </div>
  );
}

function Shelf({ row, open, pick }: { row: Row; open: string | null; pick: (slug: string) => void }) {
  const book = row.books.find((b) => b.slug === open), notes = useRef<HTMLDivElement>(null);
  useEffect(() => { if (book) notes.current?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [book]);
  return (
    <div className={book ? "lg:col-span-2" : ""}>
      <h3 className="font-serif text-[1.45rem] font-medium leading-tight text-ink">{row.title}</h3>
      <ul className="shelf">
        {row.books.map((b) => {
          const h = hash(b.slug), noted = b.notes.length > 0, style = { "--h": `${208 + (h % 5) * 11}px`, "--w": `${(noted ? 40 + Math.min(13, b.notes.length * 2) : 35 + (h % 3) * 2) + (b.title.length > 30 ? 8 : 0)}px`, "--cloth": CLOTH[h % CLOTH.length] } as React.CSSProperties;
          const label = <><b>{b.title}</b>{b.author && <i>{b.author.replace(/ Jr\.$/, "").split(" ").at(-1)}</i>}</>;
          return (
            <li key={b.slug}>
              {noted
                ? <button type="button" className="spine noted" style={style} aria-expanded={open === b.slug} onClick={() => pick(b.slug)}>{label}</button>
                : <span className="spine" style={style}>{label}</span>}
            </li>
          );
        })}
      </ul>
      {book && (
        <div ref={notes} className="margins">
          <div>
            <h4>{book.title}</h4>
            {book.author && <p className="by">{book.author}</p>}
            <button type="button" onClick={() => pick(book.slug)}>Put it back</button>
          </div>
          <div className="lines">
            {book.notes.map((n, i) => n.kind === "quote"
              ? <blockquote key={i}>{n.text}{n.page != null && <cite>p. {n.page}</cite>}</blockquote>
              : <p key={i}>{n.text}{n.page != null && <cite>p. {n.page}</cite>}</p>)}
          </div>
        </div>
      )}
    </div>
  );
}
