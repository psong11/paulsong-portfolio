// The story at the top of the landing page: one zoom, from the planet to a
// molecule, stopping at a project each time. Sizes are real. Keep each stop to
// a problem, what was built, and one link; the full list lives further down.

export type Stop = {
  id: string;
  /** Name on the ruler. */
  mark: string;
  /** True size in meters, for the ruler. */
  meters: number;
  /** The same size, in words. */
  size: string;
  title: string;
  body: string[];
  note?: string;
  link?: { href: string; label: string };
  also?: { href: string; label: string }[];
};

export const STOPS: Stop[] = [
  {
    id: "planet",
    mark: "Relievo",
    meters: 12_742_000,
    size: "12,742 kilometers",
    title: "What should the world grow, and where?",
    body: [
      "The answers are public, but they’re scattered across the UN, NASA and a dozen other sources. Relievo puts them on one globe. Click anywhere to see its soil, what’s grown and raised there now, what could grow there by the 2050s, and how strained the land is.",
      "The colors here are Relievo’s map of natural habitats. Drag to turn it.",
    ],
    link: { href: "https://relievo.paulsong.dev", label: "Open Relievo" },
  },
  {
    id: "city",
    mark: "Odorless",
    meters: 15_000,
    size: "15 kilometers",
    title: "A smell emptied my town. There was no leak.",
    body: [
      "In December 2025 a crew in Bentonville added too much odorant to the gas, and people evacuated. I wanted to know why a gas network still depends on noses, so I built a model of ours and solved the pressure in every pipe.",
      "Thicker lines carry more of the town. Point at one to see who goes cold if it shuts on a 0°F morning.",
    ],
    note: "Pipes are a reconstruction from public street and address data, not the utility’s map.",
    link: { href: "https://bentonville-gas-sim.vercel.app", label: "Open Odorless" },
  },
  {
    id: "farm",
    mark: "kepler452b",
    meters: 25,
    size: "25 meters",
    title: "Small farms run on timers and memory",
    body: [
      "Water goes on whether or not it rained, and what’s known about the soil lives in one person’s head. kepler452b is a set of small solar-powered boards that report how they’re doing over WiFi, tested on a farm where I volunteer.",
      "It starts with the dull part, staying alive without a cable, because everything else has to stand on that.",
    ],
    link: { href: "/kepler452b", label: "Read the build" },
  },
  {
    id: "duck",
    mark: "open-duck",
    meters: 0.42,
    size: "42 centimeters",
    title: "Every time it stood up, it died",
    body: [
      "For four days I blamed the battery, the charger, the motors. Five diagnoses, all wrong. The battery was fine: two hips were being told to turn the wrong way.",
      "The next thing it did was walk, badly, for 62 seconds.",
    ],
    link: { href: "/open-duck", label: "Read the journal" },
  },
  {
    id: "plants",
    mark: "wy2z",
    meters: 0.35,
    size: "35 centimeters",
    title: "Someone had to look after the tomato",
    body: [
      "A farm sent me home with a tomato and two zinnias, right before I left town for weeks. So I built them a caretaker: a camera, a pump, and Claude looking at each photo to decide if it was time to water.",
      "It ran on its own for about two weeks, and every failure is written down.",
    ],
    link: { href: "https://wy2z.vercel.app", label: "See the plant lab" },
    also: [
      { href: "https://github.com/psong11/jetson-yolo-stream", label: "The camera, learning to see" },
      { href: "/floradex", label: "Floradex, which names the plant" },
    ],
  },
  {
    id: "paper",
    mark: "ONSC Digitizer",
    meters: 0.279,
    size: "28 centimeters",
    title: "Decades of campers, in boxes of paper",
    body: [
      "The Ozark Natural Science Center wanted to find its old campers again, but their names were on handwritten forms. Now a volunteer takes a photo, Claude reads the handwriting, and the volunteer checks it before anything is saved.",
      "Months of retyping became seconds a form.",
    ],
    note: "The form shown here is made up.",
    link: { href: "https://github.com/psong11/onsc-alumni-project", label: "View the code" },
  },
  {
    id: "knit",
    mark: "Madeja",
    meters: 0.13,
    size: "13 centimeters",
    title: "See it before you knit it",
    body: [
      "I knit my mom a cable scarf in a hand-dyed green called Ivy. With yarn like that, you can’t tell how the colors will fall until you’ve knit them.",
      "Madeja (Spanish for skein) shows you first. Pick a Malabrigo color, describe a pattern in plain words, and it runs the yarn through every stitch. It knit this piece, too. Try another color.",
    ],
    link: { href: "https://madeja.paulsong.dev", label: "Open Madeja" },
    also: [{ href: "#scarf", label: "See the real scarf" }],
    note: "Not affiliated with Malabrigo.",
  },
  {
    id: "voice",
    mark: "Vayomer",
    meters: 0.085,
    size: "85 millimeters",
    title: "A voice that lives in the room",
    body: [
      "Every voice assistant I’ve used is a rented ear in someone else’s building. This one hears through a microphone I soldered and speaks from a small computer I own. Only the thinking step leaves the room.",
      "It’s called Vayomer. Scroll on to see where the name came from.",
    ],
    link: { href: "https://github.com/psong11/vayomer", label: "View the code" },
  },
  {
    id: "letter",
    mark: "Ezra",
    meters: 0.003,
    size: "3 millimeters",
    title: "The first thing anyone says",
    body: ["Ezra opens the Bible in its first languages, one word at a time, for people who never learned them. This is Genesis 1:3. Pick a word."],
    link: { href: "https://ezra-zeta.vercel.app", label: "Open Ezra" },
  },
  {
    id: "molecule",
    mark: "Valence",
    meters: 0.000_000_001,
    size: "1 nanometer",
    title: "This is the caffeine in that coffee",
    body: [
      "Chemistry usually arrives as flat drawings and a wall of vocabulary. Valence starts with the shape: name a molecule, or just describe it, then turn it over and watch it react.",
      "Drag to turn this one.",
    ],
    link: { href: "https://valence.paulsong.dev", label: "Open Valence" },
  },
];

/** Genesis 1:3, right to left. */
export const WORDS: { he: string; say: string; means: string }[] = [
  { he: "וַיֹּאמֶר", say: "vayomer", means: "and he said. The voice assistant’s name." },
  { he: "אֱלֹהִים", say: "elohim", means: "God" },
  { he: "יְהִי", say: "yehi", means: "let there be" },
  { he: "אוֹר", say: "or", means: "light" },
  { he: "וַיְהִי־", say: "vayehi", means: "and there was. The same word as “let there be,” one letter longer." },
  { he: "אוֹר", say: "or", means: "light" },
];

/** What's on the table at the end, and where each thing leads. */
export const PICKS: { at: string; label: string; href: string; up: number; left?: boolean }[] = [
  { at: "globe", label: "Relievo", href: "https://relievo.paulsong.dev", up: 0.27 },
  { at: "map", label: "Odorless", href: "https://bentonville-gas-sim.vercel.app", up: 0.03 },
  { at: "knit", label: "Madeja", href: "https://madeja.paulsong.dev", up: 0.04 },
  { at: "voice", label: "Vayomer", href: "https://github.com/psong11/vayomer", up: 0.08, left: true },
  { at: "duck", label: "open-duck", href: "/open-duck", up: 0.44 },
  { at: "forms", label: "ONSC Digitizer", href: "https://github.com/psong11/onsc-alumni-project", up: 0.03 },
  { at: "kit", label: "Valence", href: "https://valence.paulsong.dev", up: 0.06 },
  { at: "eye", label: "jetson-yolo", href: "https://github.com/psong11/jetson-yolo-stream", up: 0.16 },
  { at: "plants", label: "wy2z", href: "https://wy2z.vercel.app", up: 0.55 },
  { at: "book", label: "Ezra", href: "https://ezra-zeta.vercel.app", up: 0.065 },
  { at: "phone", label: "Floradex", href: "/floradex", up: 0.3 },
  { at: "node", label: "kepler452b", href: "/kepler452b", up: 0.2 },
];
