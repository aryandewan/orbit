import { Cover } from "@/features/widgets/renderers/cover";
import { cn } from "@/lib/utils";

type Item = { id: string; name: string | null; coverUrl: string | null };

/** A row of covers. The newest one gets the orange label. */
export function Strand({ items, newest, className }: { items: readonly Item[]; newest?: string; className?: string }) {
  return (
    <ol className={cn("grid grid-cols-4 gap-1.5 nav:grid-cols-8 nav:gap-2", className)}>
      {items.map((item, index) => (
        <li key={item.id} className={cn("min-w-0", index < items.length - 4 && "max-nav:hidden")}>
          <CoverThumb url={item.coverUrl} className="rounded-[10px] nav:rounded-xl" />
          {item.name ? (
            <span className={cn("mt-1.5 block truncate text-small", item.id === newest ? "font-medium" : "text-muted-foreground")}>
              {item.id === newest ? <span aria-hidden className="mr-1.5 inline-block size-2 rounded-full bg-now align-[1px]" /> : null}
              {item.name}
            </span>
          ) : null}
        </li>
      ))}
    </ol>
  );
}

export function CoverThumb({ url, mark = "", className }: { url: string | null; mark?: string; className?: string }) {
  return (
    <span
      className={cn(
        "relative block aspect-[3/4] overflow-hidden bg-[#e3e3e1] [&_.cv]:block [&_.cv]:size-full [&_.cv-n]:absolute [&_.cv-n]:inset-0 [&_.cv-n]:grid [&_.cv-n]:place-items-center [&_.cv-n]:text-xl [&_.cv-n]:text-muted-foreground [&_img]:relative [&_img]:size-full [&_img]:object-cover",
        className,
      )}
    >
      <Cover url={url} mark={mark} />
    </span>
  );
}
