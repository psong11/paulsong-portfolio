import Image from "next/image";
import type { OutsidePhoto } from "@/content/outside";

// A loose photo wall — CSS multi-columns so every photo keeps its natural
// proportions and the wall packs itself, like prints taped up in a stairwell.
// No mats, no captions: these are snapshots, not gallery pieces.
export function OutsideGallery({ photos }: { photos: OutsidePhoto[] }) {
  if (photos.length === 0) return null;

  return (
    <section className="part" id="outside">
      <header className="max-w-2xl">
        <h2 className="head">
          I love exploring new places and learning new systems.
        </h2>
        <p className="lede">
          From hiking Ozark bluffs, catching trout on the White River, and
          foraging morels on the forest floor to learning about supply chain
          logistics and hydroponics, it is incredible how technology has also
          evolved alongside natural systems.
        </p>
      </header>

      <div className="mt-10 columns-2 gap-4 sm:gap-6 lg:columns-3">
        {photos.map((photo) => (
          // Padding, not margin: Safari carries a margin over to the top of the next column.
          <figure key={photo.id} className="break-inside-avoid pb-8">
            <Image
              src={photo.src}
              alt={photo.alt}
              width={photo.width}
              height={photo.height}
              sizes="(max-width: 1024px) 50vw, 33vw"
              className="h-auto w-full"
            />
            <figcaption className="mt-2 font-serif text-[1.02rem] italic leading-snug text-ink-muted">
              {photo.caption}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
