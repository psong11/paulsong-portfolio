"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { Part } from "@/content/contents";
import "./contents.css";

const PLAIN = 2; // a section without ticks still takes this many ticks' worth of line
const HEAD = 25, FOOT = 19; // px clear of this section's label before the first tick, and of the next one's after the last
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const card = (e: HTMLElement) => e.querySelector<HTMLElement>("[data-card]");

/** Move the page. A short hop glides; a long one cuts, or it would drag the zoom through every world on the way. */
function travel(top: number) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches, far = Math.abs(top - scrollY) > innerHeight * 2.5;
  if (still || (far && !document.startViewTransition)) scrollTo({ top, behavior: "instant" });
  else if (far) document.startViewTransition(() => scrollTo({ top, behavior: "instant" }));
  else scrollTo({ top, behavior: "smooth" });
}
function visit(e: HTMLElement) {
  const c = card(e), b = (c ?? e).getBoundingClientRect(), room = innerHeight - b.height;
  travel(scrollY + b.top - (c ? Math.max(40, innerWidth < 860 ? room * 0.96 - 58 : room / 2) : e.matches("section") ? 0 : innerHeight * 0.34));
}

/** Where you are on the page and what else is on it: a rail down the left of a wide screen, a bar along the bottom of a small one. */
export function Contents({ parts }: { parts: Part[] }) {
  const rail = useRef<HTMLElement>(null), marker = useRef<HTMLDivElement>(null), done = useRef<HTMLDivElement>(null), bar = useRef<HTMLButtonElement>(null), sheet = useRef<HTMLDialogElement>(null);
  const stops = useRef<HTMLElement[][]>([]);
  const [here, setHere] = useState({ part: 0, stop: "" }), [open, setOpen] = useState(-1), [aim, setAim] = useState<{ y: number; name: string } | null>(null);

  useEffect(() => {
    const story = document.querySelector<HTMLElement>(".zoom")!;
    const sections = parts.map((p) => document.getElementById(p.id)!);
    // The story and the list under it are one part: Projects.
    stops.current = sections.map((s, i) => [...(i ? [] : story.querySelectorAll<HTMLElement>("[data-stop]")), ...(s.matches("[data-stop]") ? [s] : []), ...s.querySelectorAll<HTMLElement>("[data-stop]")]);
    let frame = 0, key = "";
    const read = () => {
      frame = 0;
      const vh = innerHeight, left = document.documentElement.scrollHeight - vh - scrollY;
      // The reading line sits a third of the way down, and slides to the bottom as the page runs out so the last parts get their turn.
      const line = vh * (0.36 + 0.64 * (1 - clamp(left / (vh * 0.9))));
      const tops = sections.map((s, i) => (i ? s.getBoundingClientRect().top : story.getBoundingClientRect().top + line)), end = sections.at(-1)!.getBoundingClientRect().bottom;
      let part = 0;
      tops.forEach((t, i) => { if (t <= line) part = i; });
      const from = tops[part], to = tops[part + 1] ?? Math.max(end, vh);
      const list = parts[part].ticks ? stops.current[part] : [];
      let stop = "", along = clamp((line - from) / (to - from));
      if (list.length) {
        // Cards count from their middle, so the marker is on the tick while the card is being read.
        const at = list.map((e) => { const c = card(e); if (!c) return e.getBoundingClientRect().top - line; const b = c.getBoundingClientRect(); return (b.top + b.bottom) / 2 - vh * (innerWidth < 860 ? 0.7 : 0.5); });
        const n = list.length, k = at.findLastIndex((y) => y <= 0), a = k < 0 ? from - line : at[k], b = k + 1 < n ? at[k + 1] : to - line;
        const f = b > a ? clamp(-a / (b - a)) : 0;
        // In marker space, tick j is at j + 1 and the circle is at 0.
        along = k < 0 ? f / (n + 1) : (k + 1 + f) / (n + 1);
        stop = list[Math.min(n - 1, Math.max(0, k + (f > 0.6 && k + 1 < n ? 1 : 0)))].dataset.stop!;
        if (k < 0 && f < 0.6) stop = "";
      }
      const li = rail.current!.querySelectorAll<HTMLElement>("li")[part];
      if (li.offsetHeight) {
        const y = li.offsetTop + spot(along * ((list.length || 0) + 1), list.length, li.offsetHeight);
        marker.current!.style.transform = `translateY(${y.toFixed(1)}px)`;
        done.current!.style.transform = `scaleY(${(y / rail.current!.offsetHeight).toFixed(4)})`;
      }
      bar.current!.querySelectorAll<HTMLElement>("i").forEach((s, i) => s.style.setProperty("--full", String(i < part ? 1 : i > part ? 0 : along)));
      bar.current!.dataset.away = String(scrollY < vh * 0.55);
      const k = part + stop;
      if (k !== key) { key = k; setHere({ part, stop }); }
    };
    const soon = () => { frame ||= requestAnimationFrame(read); };
    read();
    addEventListener("scroll", soon, { passive: true });
    addEventListener("resize", soon);
    // Books opening and photos arriving change the page's length.
    const ro = new ResizeObserver(soon);
    ro.observe(document.body);
    return () => { cancelAnimationFrame(frame); removeEventListener("scroll", soon); removeEventListener("resize", soon); ro.disconnect(); };
  }, [parts]);

  const jump = (e: React.MouseEvent, i: number) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    sheet.current?.close();
    setOpen(-1);
    const s = document.getElementById(parts[i].id)!, first = i ? s : stops.current[0][0];
    history.replaceState(history.state, "", `#${parts[i].id}`);
    visit(first);
    first.tabIndex = -1;
    first.focus({ preventScroll: true });
  };

  // The line itself is a scrubber: the nearest tick lights up under the pointer, and a click goes there.
  const nearest = (e: React.PointerEvent | React.MouseEvent) => {
    const y = e.clientY - rail.current!.getBoundingClientRect().top;
    let best: { y: number; name: string; el: HTMLElement } | null = null;
    rail.current!.querySelectorAll<HTMLElement>("li").forEach((li, i) => {
      const n = parts[i].ticks ? stops.current[i].length : 0;
      const put = (at: number, name: string, el: HTMLElement) => { if (!best || Math.abs(at - y) < Math.abs(best.y - y)) best = { y: at, name, el }; };
      if (!n) put(li.offsetTop, "", stops.current[i][0] ?? document.getElementById(parts[i].id)!);
      for (let j = 0; j < n; j++) put(li.offsetTop + spot(j + 1, n, li.offsetHeight), stops.current[i][j].dataset.stop!, stops.current[i][j]);
    });
    return best as { y: number; name: string; el: HTMLElement } | null;
  };

  const next = parts[here.part + 1];
  return (
    <>
      <nav className="rail" aria-label="On this page" ref={rail} data-story={here.part === 0 || undefined} onPointerLeave={() => setOpen(-1)}>
        <div className="line" aria-hidden onPointerMove={(e) => { const n = nearest(e); setAim(n && { y: n.y, name: n.name }); }} onPointerLeave={() => setAim(null)} onClick={(e) => { const n = nearest(e); if (n) visit(n.el); }} />
        <div className="done" aria-hidden ref={done} />
        <ol>
          {parts.map((p, i) => (
            <li key={p.id} style={{ flexGrow: p.ticks || PLAIN, "--i": i } as React.CSSProperties} data-past={i < here.part || undefined}>
              <a href={`#${p.id}`} aria-current={i === here.part ? "location" : undefined} onClick={(e) => jump(e, i)} onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(i)} onFocus={(e) => e.target.matches(":focus-visible") && setOpen(i)} onBlur={() => setOpen(-1)}>{p.label}</a>
              {Array.from({ length: p.ticks }, (_, j) => <i key={j} aria-hidden style={{ top: `calc(${HEAD}px + (100% - ${HEAD + FOOT}px) * ${j / (p.ticks - 1)})` }} />)}
              <div className="peek" aria-hidden data-on={(open === i && i !== here.part) || undefined} data-low={i > parts.length / 2 || undefined}><Peek part={p} show={open >= 0} /></div>
            </li>
          ))}
        </ol>
        <div className="marker" aria-hidden ref={marker} data-quiet={aim ? "1" : undefined}><span key={here.stop}>{here.stop}</span></div>
        {aim && <div className="aim" aria-hidden style={{ transform: `translateY(${aim.y}px)` }}><span>{aim.name}</span></div>}
      </nav>

      <button type="button" className="bar" ref={bar} data-away="true" aria-haspopup="dialog" onClick={() => { sheet.current?.showModal(); sheet.current?.querySelector<HTMLElement>("div")?.focus(); }}>
        <span className="track" aria-hidden>{parts.map((p) => <i key={p.id} style={{ flexGrow: p.ticks || PLAIN }} />)}</span>
        <span className="now"><b>{parts[here.part].label}</b> <em>{here.stop}</em></span>
        <span className="next">{next ? `Next: ${next.label}` : "Contents"}</span>
      </button>
      <dialog className="sheet" ref={sheet} aria-label="On this page" onClick={(e) => e.target === e.currentTarget && sheet.current?.close()}>
        {/* Takes focus on opening, so Safari doesn't ring the Close button. */}
        <div tabIndex={-1}>
          <header><p>On this page</p><button type="button" onClick={() => sheet.current?.close()}>Close</button></header>
          <ol>
            {parts.map((p, i) => (
              <li key={p.id} data-past={i < here.part || undefined}>
                <a href={`#${p.id}`} aria-current={i === here.part ? "location" : undefined} onClick={(e) => jump(e, i)}><b>{p.label}</b><span>{p.note}</span></a>
              </li>
            ))}
          </ol>
        </div>
      </dialog>
    </>
  );
}

/** Pixels down a section of the rail: `t` counts ticks, with the circle at 0 and the first tick at 1. */
function spot(t: number, n: number, h: number) {
  if (!n) return t * h;
  const run = h - HEAD - FOOT;
  return t <= 1 ? t * HEAD : t >= n ? h - FOOT + (t - n) * FOOT : HEAD + ((t - 1) / (n - 1)) * run;
}

function Peek({ part, show }: { part: Part; show: boolean }) {
  // Pictures wait for the first hover, so the rail costs nothing to load.
  const [seen, setSeen] = useState(false);
  if (show && !seen) setSeen(true);
  return (
    <div>
      {part.peek && <div className="pics">{part.peek.map((x) => <span key={x.src} data-whole={x.whole || undefined}>{seen && <Image src={x.src} alt="" fill sizes="96px" loading="eager" />}</span>)}</div>}
      <p>{part.note}</p>
    </div>
  );
}
