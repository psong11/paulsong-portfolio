import { PROJECTS } from "@/content/projects";
import { PATH } from "@/content/path";
import { COMMUNITY } from "@/content/community";
import { TOOLBOX } from "@/content/toolbox";
import { ART } from "@/content/art";
import { FILMS } from "@/content/films";
import { BOOKS } from "@/content/books";
import { INFLUENCES } from "@/content/influences";
import { Contents } from "@/components/contents";
import { CONTENTS } from "@/content/contents";
import { ZoomStory } from "@/components/zoom/zoom-story";
import { ProjectIndex } from "@/components/project-index";
import { PathTimeline } from "@/components/path-timeline";
import { CommunitySection } from "@/components/community-section";
import { Toolbox } from "@/components/toolbox";
import { ArtGallery } from "@/components/art-gallery";
import { FilmGallery } from "@/components/film-gallery";
import { ReadingShelf } from "@/components/reading-shelf";
import { OutsideGallery } from "@/components/outside-gallery";
import { OUTSIDE } from "@/content/outside";
import { InfluenceList } from "@/components/influence-list";
// import { GradSchoolNote } from "@/components/grad-school-note";

export default function HomePage() {
  return (
    <main>
      <Contents parts={CONTENTS} />
      <ZoomStory />
      <div className="after pb-16">
      <ProjectIndex projects={PROJECTS} />

      {/* Path */}
      <PathTimeline stops={PATH} />

      {/* Serving and building community */}
      <CommunitySection entries={COMMUNITY} />

      {/* Toolbox */}
      <Toolbox clusters={TOOLBOX} />

      {/* Outside — the photo wall */}
      <OutsideGallery photos={OUTSIDE} />

      {/* Visual art */}
      <ArtGallery pieces={ART} />

      {/* Stop-motion films */}
      <FilmGallery films={FILMS} />

      {/* Reading */}
      <ReadingShelf books={BOOKS} />

      {/* Formative canon — the fun one */}
      <InfluenceList influences={INFLUENCES} />

      {/* Currently enrolled — a program, not a project.
          Hidden for now, per Paul — uncomment (and its import) to restore. */}
      {/* <GradSchoolNote /> */}

      {/* Footer */}
      <footer className="part flex flex-wrap items-baseline justify-between gap-x-10 gap-y-4 font-serif text-[1.1rem]">
        <p>
          Say hello at{" "}
          <a href="mailto:paulsong24@gmail.com" className="text-ink underline underline-offset-4">paulsong24@gmail.com</a>
        </p>
        <details className="text-ink-muted">
          <summary className="cursor-pointer">What the pictures are made of</summary>
          <p className="mt-3 max-w-[60ch] text-[1rem] leading-relaxed">
            Everything in the zoom is drawn live in your browser. Coastlines and relief are from Natural Earth; habitats from RESOLVE Ecoregions 2017 (CC BY 4.0), by way of Relievo. Bentonville&rsquo;s streets and buildings are &copy; <a className="underline" href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>; its gas mains are my own reconstruction from Odorless. The robot is the <a className="underline" href="https://github.com/apirrone/Open_Duck_Mini">Open Duck Mini v2</a> CAD (Apache 2.0). The knitting follows Madeja&rsquo;s own stitch paths, in colors sampled from Malabrigo&rsquo;s photos of Rios. Caffeine&rsquo;s shape is PubChem&rsquo;s.
          </p>
        </details>
      </footer>
      </div>
    </main>
  );
}
