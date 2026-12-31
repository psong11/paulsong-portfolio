import Image from "next/image";
import type { Film } from "@/content/films";

// Native <video> with a poster and controls — click to play. preload="none"
// so the 8MB clip isn't fetched until wanted. Art films keep their audio.
function FilmCard({ film }: { film: Film }) {
  const { title, src, poster, medium, silent, bts } = film;

  return (
    <figure className="flex flex-col">
      <video
        controls
        preload="none"
        poster={poster}
        aria-label={title}
        className="aspect-video w-full bg-black"
      >
        <source src={src} type="video/mp4" />
      </video>

      <figcaption className="mt-3 flex items-baseline justify-between gap-3">
        <span className="font-serif text-[1.2rem] italic leading-tight text-ink">
          {title}
        </span>
        {silent && <span className="shrink-0 font-serif text-[1.02rem] text-ink-muted">Silent</span>}
      </figcaption>
      <p className="mt-1 font-serif text-[1.02rem] text-ink-muted">{medium}</p>

      {bts && (
        <div className="mt-4">
          <p className="mb-2 font-serif text-[1.02rem] italic text-ink-muted">Behind the scenes</p>
          <Image
            src={bts.src}
            alt={bts.alt}
            width={bts.width}
            height={bts.height}
            sizes="(max-width: 640px) 100vw, 50vw"
            className="h-auto w-full"
          />
        </div>
      )}
    </figure>
  );
}

export function FilmGallery({ films }: { films: Film[] }) {
  if (films.length === 0) return null;

  return (
    <section className="part" id="films">
      <header className="max-w-2xl">
        <h2 className="head">
          Frame by frame, by hand.
        </h2>
        <p className="lede">
          Two short films from a stop-motion class &mdash; Harvard&rsquo;s Art,
          Film &amp; Visual Studies department, spring 2023.
        </p>
      </header>

      <div className="mt-10 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2">
        {films.map((film) => (
          <FilmCard key={film.slug} film={film} />
        ))}
      </div>
    </section>
  );
}
