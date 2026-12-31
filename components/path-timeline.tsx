import Image from "next/image";
import { NOW, NOW_READING } from "@/content/now";
import type { PathStop } from "@/content/path";

// Me on the left, holding still; the stops go by on the right.
export function PathTimeline({ stops }: { stops: PathStop[] }) {
  if (stops.length === 0) return null;
  const now: [string, React.ReactNode][] = [
    ["Now", <><span className="text-ink-faint">{NOW.wayback.map((p) => `${p} → `).join("")}</span><span className="text-ink">{NOW.now}</span></>],
    ["Building", NOW.building],
    ["Reading", NOW_READING],
  ];

  return (
    <section className="part" id="experience">
      <h2 className="head">The road so far, and what each stop taught.</h2>
      <div className="mt-12 grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,320px)_1fr] lg:gap-20">
        <aside className="self-start lg:sticky lg:top-10">
          <Image
            src="/paul-grad-portrait.jpg"
            alt="Paul Song at Harvard commencement — smiling in cap and gown in front of a crimson Veritas banner."
            width={1018}
            height={1600}
            sizes="(max-width: 1024px) 70vw, 320px"
            className="aspect-[4/5] w-full max-w-[320px] object-cover object-[50%_88%]"
          />
          <dl className="mt-6 grid max-w-[320px] gap-3.5 font-serif text-[1.05rem] leading-snug">
            {now.filter(([, v]) => v).map(([k, v]) => (
              <div key={k}>
                <dt className="text-[0.95rem] text-leaf">{k}</dt>
                <dd className="italic text-ink-muted">{v}</dd>
              </div>
            ))}
          </dl>
        </aside>
        <ol className="font-serif">
          {stops.map((s) => (
            <li key={`${s.years}-${s.org}-${s.role}`} data-stop={s.years} className="grid grid-cols-1 gap-x-8 gap-y-1 border-t border-line py-6 last:border-b sm:grid-cols-[6.2rem_1fr]">
              <span className="pt-1 text-[1.1rem] tabular-nums lining-nums text-ink-muted">{s.years}</span>
              <div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  {s.logo && <Image src={s.logo} alt="" aria-hidden width={30} height={30} className="h-[30px] w-[30px] shrink-0 object-contain" />}
                  <h3 className="text-[1.45rem] font-semibold leading-tight tracking-tight text-ink">{s.org}</h3>
                  <span className="text-[1.05rem] font-semibold italic text-ink-muted">{s.role}</span>
                </div>
                <p className="mt-1.5 text-[1.15rem] italic text-leaf">{s.lesson}</p>
                {s.detail && <p className="mt-1 max-w-[62ch] text-[1.02rem] leading-relaxed text-ink-muted">{s.detail}</p>}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
