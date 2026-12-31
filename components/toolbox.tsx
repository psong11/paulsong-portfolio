import type { ToolCluster } from "@/content/toolbox";

// A cluster is a serif name, a mono line of terms, and its receipts. The
// receipts line is the whole point — every claim points back at the work.
function ClusterCard({ cluster }: { cluster: ToolCluster }) {
  const { name, terms, receipts } = cluster;

  return (
    <div className="border-t border-line pt-5 font-serif">
      <h3 className="text-[1.45rem] font-medium leading-tight text-ink">{name}</h3>
      <p className="mt-2.5 text-[1.05rem] leading-relaxed">{terms.join(", ")}</p>
      <p className="mt-2.5 text-[1.05rem] italic text-leaf">See {receipts.join(", ")}</p>
    </div>
  );
}

export function Toolbox({ clusters }: { clusters: ToolCluster[] }) {
  if (clusters.length === 0) return null;

  return (
    <section className="part" id="tools">
      <header className="max-w-2xl">
        <h2 className="head">
          The tools, with receipts.
        </h2>
        <p className="lede">
          Only what I&rsquo;ve actually shipped with — every cluster points
          back at the work above that proves it.
        </p>
      </header>

      <div className="mt-10 grid grid-cols-1 gap-x-12 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
        {clusters.map((cluster) => (
          <ClusterCard key={cluster.name} cluster={cluster} />
        ))}
      </div>
    </section>
  );
}
