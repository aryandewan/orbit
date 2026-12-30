import { cn } from "@/lib/utils";

/** Falls back to the first letter of the name on a quiet circle. */
export function Avatar({
  src,
  name,
  size = 44,
  className,
}: {
  src: string | null;
  name: string;
  size?: number;
  className?: string;
}) {
  const initial = Array.from(name.trim())[0]?.toUpperCase() ?? "";
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center overflow-hidden rounded-full bg-[#e3e3e1] font-medium select-none",
        className,
      )}
      style={{ width: size, height: size, fontSize: size * 0.42 }}
      aria-hidden
    >
      {src ? (
        // Creator pictures are already resized before upload.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" width={size} height={size} className="size-full object-cover" />
      ) : (
        initial
      )}
    </span>
  );
}
