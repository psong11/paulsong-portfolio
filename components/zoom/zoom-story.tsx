"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import dyes from "@/content/dyes.json";
import { PICKS, STOPS, WORDS, type Stop } from "@/content/zoom";
import type { Main, Stage, Tag } from "./stage";
import "./zoom.css";

const LINKS = [
  ["Projects", "#projects"],
  ["GitHub", "https://github.com/psong11"],
  ["LinkedIn", "https://www.linkedin.com/in/paulsong24/"],
  ["Email", "mailto:paulsong24@gmail.com"],
  ["Resume", "/resume.pdf"],
];
const LAST = STOPS.length + 1;
const out = (href: string) => (/^https?:|\.pdf$/.test(href) ? { target: "_blank", rel: "noopener noreferrer" } : {});
const street = (s: string) => s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/\b(Sw|Se|Nw|Ne)\b/g, (c) => c.toUpperCase());

export function ZoomStory() {
  const root = useRef<HTMLDivElement>(null), host = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), tip = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);
  const [chapter, setChapter] = useState(0), [main, setMain] = useState<Main | null>(null), [ready, setReady] = useState(false), [failed, setFailed] = useState(false);

  useEffect(() => {
    let gone = false, off = () => {};
    (async () => {
      const { Stage: S, AT, TOWN } = await import("./stage");
      if (gone || !host.current || !canvas.current || !root.current) return;
      let st: Stage;
      try { st = new S(host.current, canvas.current); } catch { setFailed(true); return; }
      stage.current = st;
      if (process.env.NODE_ENV !== "production") (window as unknown as { stage: Stage }).stage = st;
      const el = root.current, cards = [...el.querySelectorAll<HTMLElement>("[data-card]")];
      const where: Record<string, Omit<Tag, "el">> = {
        gilroy: { world: "earth", at: TOWN.gilroy, chapter: 0 }, boston: { world: "earth", at: TOWN.boston, chapter: 0 }, home: { world: "earth", at: TOWN.home, chapter: 0 },
        square: { world: "city", at: new THREE.Vector3(0, 20, 0), chapter: 2 }, office: { world: "city", at: new THREE.Vector3(1687, 20, 977), chapter: 2 }, school: { world: "city", at: new THREE.Vector3(1176, 20, 2463), chapter: 2 },
        ...Object.fromEntries(PICKS.map((p) => [`pick-${p.at}`, { world: "table" as const, at: AT[p.at as keyof typeof AT].clone().add(new THREE.Vector3(0, p.up, 0)), chapter: LAST }])),
      };
      st.tags = [...el.querySelectorAll<HTMLElement>("[data-tag]")].map((e) => ({ el: e, ...where[e.dataset.tag!] }));
      st.onMain = (m, x, y) => { setMain(m); if (tip.current) tip.current.style.transform = `translate(${x}px, ${y}px)`; };
      st.onReady = (w) => { if (w === "earth") setReady(true); };

      // The world holds still while a card is being read and moves in the gap between cards.
      let now = -1;
      const name = cards[0].closest("section, .hero, header")!.querySelector("h1")!, thesis = cards[0].closest("section, .hero, header")!.querySelector(".thesis")!;
      const look = () => {
        const vh = innerHeight, boxes = cards.map((c) => c.getBoundingClientRect());
        const enter = boxes.map((b) => b.top - vh * 0.72), leave = boxes.map((b) => b.bottom - vh * 0.3);
        let p = LAST;
        for (let i = 0; i <= LAST; i++) {
          if (leave[i] > 0 || i === LAST) { p = i; if (i > 0 && enter[i] > 0) p = i - 1 + Math.min(1, Math.max(0, -leave[i - 1] / (enter[i] - leave[i - 1]))); break; }
        }
        // A jump link or a restored scroll lands there; it doesn't fly past everything on the way.
        const leap = Math.abs(p - st.goal) > 1.2;
        st.goal = p;
        st.inset = boxes[1].left;
        const c = Math.round(p);
        // On phones the picture gives way as the card rises, so words never land on ink.
        const phone = innerWidth < 860, left = (i: number) => (phone && i > 0 && i < LAST ? Math.min(1, Math.max(0, (boxes[i].bottom / vh - 0.3) / 0.25)) : 1);
        if (c > 0) st.text = Math.max(boxes[c].height / vh + 0.05, Math.min(0.72, 1 - boxes[c].top / st.height + 0.03)) * left(c);
        else if (phone) st.gap(name.getBoundingClientRect().bottom + scrollY - 14, thesis.getBoundingClientRect().top + scrollY - 6);
        if (leap) st.jump();
        if (c !== now) { now = c; setChapter(c); }
        st.wake();
      };
      look(); st.jump();
      addEventListener("scroll", look, { passive: true });
      addEventListener("resize", look);
      off = () => { removeEventListener("scroll", look); removeEventListener("resize", look); };
      const css = getComputedStyle(document.documentElement), f = (v: string) => css.getPropertyValue(v).trim();
      st.load({ hand: f("--font-hand"), hebrew: f("--font-hebrew"), serif: f("--font-newsreader") }).catch((e) => { console.error(e); if (!st.worlds.earth) setFailed(true); });
      st.wake();
    })();
    return () => { gone = true; off(); stage.current?.dispose(); stage.current = null; };
  }, []);

  const go = (i: number) => {
    const c = root.current?.querySelectorAll<HTMLElement>("[data-card]")[i];
    if (!c) return;
    const b = c.getBoundingClientRect();
    scrollTo({ top: scrollY + b.top - Math.max(40, innerWidth < 860 ? (innerHeight - b.height) * 0.96 - 58 : (innerHeight - b.height) / 2), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  return (
    <div className="zoom" ref={root} data-ready={ready || undefined} data-failed={failed || undefined}>
      <div className="zoom-stage" ref={host} data-chapter={chapter}>
        <canvas ref={canvas} aria-hidden />
        <div className="zoom-tags">
          <span data-tag="gilroy" className="tag"><span>Gilroy</span></span>
          <span data-tag="boston" className="tag"><span>Boston</span></span>
          <span data-tag="home" className="tag here"><span>Bentonville, now</span></span>
          <span data-tag="square" className="tag"><span>Downtown square</span></span>
          <span data-tag="office" className="tag"><span>Walmart Home Office</span></span>
          <span data-tag="school" className="tag"><span>Bentonville High School</span></span>
          {PICKS.map((p) => <a key={p.at} data-tag={`pick-${p.at}`} className={`tag pick${p.left ? " left" : ""}`} href={p.href} {...out(p.href)} tabIndex={chapter === LAST ? 0 : -1}><span>{p.label}</span></a>)}
        </div>
        <div className="zoom-tip" ref={tip} data-on={main && chapter === 2 ? "1" : "0"}>
          {main && <span><b>{main.lost ? main.lost.toLocaleString("en-US") : "Nobody"}</b> {main.lost === 1 ? "customer goes" : main.lost ? "customers go" : "goes"} cold<small>{street(main.s)}, {main.in}-inch main</small></span>}
        </div>
        <Ruler chapter={chapter} go={go} />
      </div>

      <div className="zoom-text">
        <header className="hero">
          <div data-card>
            <h1>Paul Song</h1>
            <p className="thesis">I build things to understand them.</p>
            <p>The search for truth has led me to some interesting places: the gas pipes under my town, a small farm, the first page of Genesis in Hebrew. It turns out the Truth is all around me.</p>
            <p>Scroll to see what I&rsquo;ve built along the way.</p>
            <nav aria-label="Contact">{LINKS.map(([t, h]) => <a key={t} href={h} {...out(h)}>{t}</a>)}</nav>
            <button type="button" className="down" onClick={() => go(1)} aria-label="Scroll to the first project" />
          </div>
        </header>
        {STOPS.map((s) => (
          <section key={s.id} data-stop={s.mark} aria-labelledby={`z-${s.id}`}>
            <div data-card className="card">
              <p className="size">{s.size}</p>
              <h2 id={`z-${s.id}`}>{s.title}</h2>
              {s.body.map((b) => <p key={b}>{b}</p>)}
              {s.id === "duck" && <Hips stage={stage} />}
              {s.id === "letter" && <Verse />}
              {s.id === "knit" ? <Dyes stage={stage} s={s} /> : <Go s={s} />}
              {s.note && <p className="note">{s.note}</p>}
            </div>
          </section>
        ))}
        <section className="end" aria-labelledby="z-end">
          <div data-card className="card">
            <h2 id="z-end">It all fits on one table</h2>
            <p>Every one of these started with a real problem and a person it mattered to. Pick something up.</p>
          </div>
        </section>
      </div>
    </div>
  );
}

function Go({ s }: { s: Stop }) {
  return (
    <p className="go">
      {s.link && <a className="main" href={s.link.href} {...out(s.link.href)}>{s.link.label}</a>}
      {s.also?.map((a) => <Fragment key={a.href}> <a href={a.href} {...out(a.href)}>{a.label}</a></Fragment>)}
    </p>
  );
}

function Hips({ stage }: { stage: React.RefObject<Stage | null> }) {
  const [bad, setBad] = useState(false);
  const flip = () => { const d = stage.current?.worlds.table?.duck; if (d) d.backwards = !bad; setBad(!bad); };
  return <button type="button" className="btn" aria-pressed={bad} onClick={flip}>{bad ? "Turn the hips the right way" : "Turn the hips the wrong way"}</button>;
}

// The colors as they run along the real yarn, a dozen samples each.
const STRIPS = dyes.map((d) => { const b = atob(d.strip); return Array.from({ length: 12 }, (_, i) => `rgb(${[0, 1, 2].map((k) => b.charCodeAt(i * 30 + k)).join(" ")})`).join(", "); });
const design = (color: string) => `https://madeja.paulsong.dev/#${new URLSearchParams({ make: "scarf", yarn: "rios", colors: color, pattern: "Three-strand braid all over" })}`;
function Dyes({ stage, s }: { stage: React.RefObject<Stage | null>; s: Stop }) {
  const [on, setOn] = useState(0), name = dyes[on].name;
  const pick = (i: number) => { setOn(i); stage.current?.dye(Uint8Array.from(atob(dyes[i].strip), (c) => c.charCodeAt(0))); };
  return (
    <>
      <div>
        <div className="dyes" role="group" aria-label="Yarn color">{dyes.map((d, i) => <button key={d.name} type="button" aria-label={d.name} title={d.name} aria-pressed={i === on} style={{ "--dye": STRIPS[i] } as React.CSSProperties} onClick={() => pick(i)} />)}</div>
        <p aria-live="polite"><i>{name}</i></p>
      </div>
      <Go s={{ ...s, link: { href: design(name), label: `Open this scarf in Madeja` } }} />
    </>
  );
}

function Verse() {
  const [on, setOn] = useState(0), w = WORDS[on];
  return (
    <div className="verse">
      <div lang="he" dir="rtl">{WORDS.map((x, i) => <button key={i} type="button" aria-pressed={i === on} onClick={() => setOn(i)} onPointerEnter={(e) => e.pointerType === "mouse" && setOn(i)}>{x.he}</button>)}</div>
      <p aria-live="polite"><i>{w.say}</i> {w.means}</p>
    </div>
  );
}

// A ruler sixteen powers of ten long, with each project at its true size.
const TOP = 7.6, LOW = -9.6;
const at = (m: number) => ((TOP - Math.log10(m)) / (TOP - LOW)) * 100;
const UNITS: [number, string][] = [[1e6, "1,000 km"], [1e3, "1 km"], [1, "1 m"], [1e-3, "1 mm"], [1e-6, "1 µm"], [1e-9, "1 nm"]];
function Ruler({ chapter, go }: { chapter: number; go: (i: number) => void }) {
  const m = chapter === 0 ? STOPS[0].meters : chapter === LAST ? 2.3 : STOPS[chapter - 1].meters;
  return (
    <nav className="ruler" aria-label="Projects by size">
      {Array.from({ length: 17 }, (_, i) => <i key={i} style={{ top: `${at(10 ** (7 - i))}%` }} data-big={(7 - i) % 3 === 0 || undefined} />)}
      {UNITS.map(([v, t]) => <span key={t} style={{ top: `${at(v)}%` }}>{t}</span>)}
      {STOPS.map((s, i) => <button key={s.id} type="button" style={{ top: `${at(s.meters)}%` }} aria-current={chapter === i + 1 || undefined} onClick={() => go(i + 1)}><b>{s.mark}</b></button>)}
      <u style={{ top: `${at(m)}%` }} />
    </nav>
  );
}
