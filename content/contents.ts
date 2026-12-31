// The contents rail: what's on the landing page, in order. Labels are one or
// two plain words; `note` is the one line shown in the peek. Stops (the ticks
// on the line) are read off the page itself, from data-stop.
import { ART } from "@/content/art";
import { BOOKS } from "@/content/books";
import { COMMUNITY } from "@/content/community";
import { FILMS } from "@/content/films";
import { OUTSIDE } from "@/content/outside";
import { PATH } from "@/content/path";
import { PROJECTS } from "@/content/projects";
import { STOPS } from "@/content/zoom";

export type Part = {
  /** The section's id on the page. */
  id: string;
  label: string;
  note: string;
  /** How many ticks it gets on the line; 0 for sections with no order to them. */
  ticks: number;
  /** Up to four small pictures for the peek. `whole` keeps logos uncropped. */
  peek?: { src: string; whole?: boolean }[];
};

const photos = (list: { id: string; src: string }[], ...ids: string[]) => ids.flatMap((id) => list.filter((x) => x.id === id).map(({ src }) => ({ src })));
const thumbs = (...slugs: string[]) => slugs.flatMap((s) => PROJECTS.filter((p) => p.slug === s && p.thumbnail).map((p) => ({ src: p.thumbnail! })));
const front = (...ids: string[]) => ids.flatMap((id) => COMMUNITY.filter((c) => c.id === id && c.photos?.length).map((c) => ({ src: c.photos![0].src })));

export const CONTENTS: Part[] = [
  { id: "projects", label: "Projects", note: `${PROJECTS.length} of them, planet to molecule`, ticks: STOPS.length + 1, peek: thumbs("open-duck", "madeja", "kepler452b") },
  { id: "experience", label: "Experience", note: "Harvard, Shure, UKG, Walmart", ticks: PATH.length, peek: ["harvard", "shure", "ukg", "walmart"].map((x) => ({ src: `/path-logos/${x}.png`, whole: true })) },
  { id: "community", label: "Community", note: "An orchestra, a culture show, a farm", ticks: COMMUNITY.length, peek: front("svyo", "hka", "treehouse-cobblestone") },
  { id: "tools", label: "Tools", note: "What I build with, and the work that proves it", ticks: 0 },
  { id: "outside", label: "Outside", note: "Ozark bluffs, trout, morels, a port", ticks: 0, peek: photos(OUTSIDE, "cliff", "trout", "cranes") },
  { id: "art", label: "Art", note: "Oil, ink, Procreate, and a scarf for my mom", ticks: 0, peek: photos(ART, "scarf", "cow", "my-kid-drew-this") },
  { id: "films", label: "Films", note: "Two stop-motion shorts", ticks: 0, peek: FILMS.map((f) => ({ src: f.poster })) },
  { id: "reading", label: "Reading", note: `${BOOKS.length} books, some with notes in the margins`, ticks: 0 },
  { id: "favorites", label: "Favorites", note: "Movies, shows and games that left a mark", ticks: 0 },
];
