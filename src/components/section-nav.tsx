import Link from "next/link";

export function SectionNav<T extends string>({
  label,
  items,
  current,
  hrefFor,
}: {
  label: string;
  items: readonly { id: T; label: string }[];
  current: T;
  hrefFor: (id: T) => string;
}) {
  return (
    <nav className="mb-6 flex flex-wrap gap-1 rounded-full bg-zinc-100 p-1 dark:bg-zinc-950/60" aria-label={label}>
      {items.map((item) => {
        const active = current === item.id;
        return (
          <Link
            key={item.id}
            href={hrefFor(item.id)}
            replace
            scroll={false}
            aria-current={active ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-full px-3 py-2 text-sm transition ${
              active
                ? "bg-white font-medium text-zinc-950 shadow-sm dark:bg-zinc-50 dark:text-zinc-950"
                : "text-zinc-600 hover:bg-white/70 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-50"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
