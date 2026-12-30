import { isInstagramCover } from "@/lib/security/urls";
import { CoverImage } from "./cover-image";

/**
 * A Reel's cover, straight from Meta's servers. Those addresses expire, so the
 * number is always drawn underneath and shows when the picture can't load.
 */
export function Cover({ url, mark, eager = false }: { url: string | null; mark: string; eager?: boolean }) {
  return (
    <span className="cv">
      <span className="cv-n" aria-hidden>
        {mark}
      </span>
      {isShowable(url) ? <CoverImage url={url} eager={eager} /> : null}
    </span>
  );
}

/** Meta's image hosts, or Orbit's own drawings on the landing page. */
const isShowable = (url: string | null): url is string => url !== null && (url.startsWith("/samples/") || isInstagramCover(url));
