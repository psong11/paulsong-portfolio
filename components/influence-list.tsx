import { type Influence } from "@/content/influences";

// One long breath of titles, the way you'd rattle them off to a friend.
export function InfluenceList({ influences }: { influences: Influence[] }) {
  if (influences.length === 0) return null;

  return (
    <section className="part" id="favorites">
      <header className="max-w-3xl">
        <h2 className="head">The movies (and shows, and games) that left a mark.</h2>
        <p className="lede">
          Kind machines, wild creatures, and tinkerers fixing broken worlds
          with whatever&rsquo;s on hand &mdash; everything I build now was
          rehearsed somewhere in this list first.
        </p>
      </header>
      <ul className="mt-10 flex flex-wrap items-baseline gap-x-7 gap-y-2.5 font-serif">
        {influences.map((x) => (
          <li key={x.title} className="text-[clamp(1.35rem,2.3vw,2rem)] leading-tight tracking-tight text-ink">
            {x.title} <span className="whitespace-nowrap text-[0.95rem] italic tracking-normal lining-nums text-ink-muted">{x.medium.replace(" · ", ", ").toLowerCase().replace("andy weir", "Andy Weir").replace("magic: the gathering", "Magic: The Gathering")}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
