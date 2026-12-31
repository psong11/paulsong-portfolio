import Image from "next/image";
import type { Project } from "@/content/projects";

const STATUS: Record<Project["status"], string> = { shipped: "Shipped", "in progress": "In progress", ongoing: "Ongoing" };

/** Every project, briefly. The zoom above tells the stories; this is the way back to any one of them. */
export function ProjectIndex({ projects }: { projects: Project[] }) {
  return (
    <section className="part" id="projects" data-stop="Every project">
      <h2 className="head">Every project</h2>
      <ul className="mt-10 grid grid-cols-1 gap-x-14 gap-y-9 md:grid-cols-2">
        {projects.map((p) => {
          const href = p.journey ? `/${p.slug}` : p.liveUrl!;
          return (
            <li key={p.slug}>
              <a href={href} {...(p.journey ? {} : { target: "_blank", rel: "noopener noreferrer" })} className="group grid grid-cols-[112px_1fr] items-start gap-5 sm:grid-cols-[168px_1fr]">
                <span className="relative block aspect-[16/11] overflow-hidden bg-mat">
                  {p.thumbnail && <Image src={p.thumbnail} alt="" fill sizes="168px" className="object-cover transition-transform duration-500 group-hover:scale-105" />}
                </span>
                <span className="font-serif">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="text-[1.45rem] font-medium leading-tight text-ink underline decoration-transparent underline-offset-4 transition-colors group-hover:decoration-current">{p.title}</span>
                    <span className="shrink-0 text-[0.95rem] italic text-ink-muted">{STATUS[p.status]}</span>
                  </span>
                  <span className="mt-1.5 block text-[1.02rem] leading-snug">{p.tagline}</span>
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
