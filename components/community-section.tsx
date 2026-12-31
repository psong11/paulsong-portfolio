import type { CommunityEntry } from "@/content/community";
import { ArtStack } from "@/components/art-stack";

const MAT =
  "border border-line bg-[#fffdf8] p-3 shadow-[0_1px_3px_rgba(31,27,22,0.08)]";

// Photos lead, big enough to see faces. Same shuffleable stack as the art.
function PhotoRow({ entry, flip }: { entry: CommunityEntry; flip: boolean }) {
  const { org, role, years, story, detail, photos, box } = entry;

  return (
    <div data-stop={entry.short ?? org} className="grid grid-cols-1 items-center gap-8 md:grid-cols-2 md:gap-16">
      <div className={flip ? "md:order-2" : ""}>
        <ArtStack photos={photos!} aspectRatio={box ? box.width / box.height : 4 / 3} sizes="(max-width: 768px) 100vw, 560px" matClass={MAT} />
      </div>
      <div className="font-serif">
        <h3 className="text-[1.9rem] font-medium leading-[1.1] tracking-tight text-ink text-balance">{org}</h3>
        <p className="mt-2 text-[1.1rem] italic text-ink-muted">{role}, <span className="lining-nums">{years}</span></p>
        <p className="mt-4 max-w-[52ch] text-[1.15rem] leading-relaxed text-pretty">{story}</p>
        {detail && <p className="mt-3 max-w-[52ch] text-[0.98rem] leading-relaxed text-ink-muted">{detail}</p>}
      </div>
    </div>
  );
}

function QuietRow({ entry }: { entry: CommunityEntry }) {
  const { org, role, years, story } = entry;

  return (
    <div data-stop={entry.short ?? org} className="border-t border-line pt-5 font-serif">
      <h3 className="text-[1.45rem] font-medium leading-tight text-ink">{org}</h3>
      <p className="mt-1 text-[1.05rem] italic text-ink-muted">{role}, <span className="lining-nums">{years}</span></p>
      <p className="mt-2 text-[1.05rem] leading-relaxed">{story}</p>
    </div>
  );
}

export function CommunitySection({ entries }: { entries: CommunityEntry[] }) {
  if (entries.length === 0) return null;

  const withPhotos = entries.filter((e) => e.photos && e.photos.length > 0);
  const quiet = entries.filter((e) => !e.photos || e.photos.length === 0);

  return (
    <section className="part" id="community">
      <header className="max-w-2xl">
        <h2 className="head">
          Serving and building community.
        </h2>
        <p className="lede">
          An orchestra, a culture show, a craft table — different rooms, same
          job: make a place people want to show up to, then say yes to
          whatever it needs.
        </p>
      </header>

      <div className="mt-14 flex flex-col gap-20 md:gap-24">
        {withPhotos.map((entry, i) => <PhotoRow key={entry.id} entry={entry} flip={i % 2 === 1} />)}
      </div>
      <div className="mt-20 grid grid-cols-1 gap-x-16 gap-y-10 md:grid-cols-2">
        {quiet.map((entry) => <QuietRow key={entry.id} entry={entry} />)}
      </div>
    </section>
  );
}
