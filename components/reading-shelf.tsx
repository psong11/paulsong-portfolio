import { SHELVES, type Book } from "@/content/books";
import { showBookThoughts } from "@/lib/flags";
import { Shelves } from "@/components/shelves";

export function ReadingShelf({ books }: { books: Book[] }) {
  // Kill-switch: when thoughts are off, strip them before anything reaches the browser.
  const shelf = showBookThoughts() ? books : books.map((b) => ({ ...b, notes: b.notes.filter((n) => n.kind !== "thought") }));
  if (shelf.length === 0) return null;

  return (
    <section className="part" id="reading">
      <header className="max-w-3xl">
        <h2 className="head">What I&rsquo;m reading, and the lines that stuck.</h2>
        <p className="lede">A running shelf, a few shelves deep. The colored ones have something written in the margins. Pull one out.</p>
      </header>
      <Shelves shelves={SHELVES.map((s) => ({ ...s, books: shelf.filter((b) => b.shelf === s.key) })).filter((s) => s.books.length)} />
    </section>
  );
}
