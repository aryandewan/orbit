import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { accountUrl, spotLink } from "@/features/widgets/platforms";
import { MAX_WIDGETS, readWidgets, widgetSchema, widgetsSchema } from "@/features/widgets/schemas";
import { videoEmbed } from "@/features/widgets/video";

const widget = (type: string, config: object, extra: object = {}) => ({
  id: randomUUID(),
  type,
  layout: { width: "full" },
  isVisible: true,
  journeyId: null,
  config,
  ...extra,
});
const valid = (value: unknown) => widgetSchema.safeParse(value).success;
const link = (url: string) => widget("link", { url, title: "", note: "" });

describe("widgets", () => {
  it("accept unfinished work, so a draft can be saved while typing", () => {
    expect(valid(link(""))).toBe(true);
    expect(valid(widget("text", { heading: "", body: "" }))).toBe(true);
  });

  it.each(["javascript:alert(1)", "data:text/html,<script>1</script>", "https://user:pass@example.com", "file:///etc/passwd", "//x"])(
    "refuse the address %s",
    (url) => expect(valid(link(url))).toBe(false),
  );

  it("refuse unknown types, layouts and missing journeys", () => {
    expect(valid(widget("html", { html: "<b>" }))).toBe(false);
    expect(valid(widget("text", { heading: "", body: "" }, { layout: { width: "huge" } }))).toBe(false);
    const journey = { style: "strip", count: 4, numbers: true, dates: false, fromStart: false };
    expect(valid(widget("journey", journey))).toBe(false);
    expect(valid(widget("journey", journey, { journeyId: randomUUID() }))).toBe(true);
    expect(valid(widget("journey", { ...journey, count: 60 }, { journeyId: randomUUID() }))).toBe(false);
  });

  it("only show pictures from Orbit's own storage", () => {
    const image = (path: string | null) => widget("image", { path, alt: "", caption: "", url: "" });
    expect(valid(image(null))).toBe(true);
    expect(valid(image(`${randomUUID()}/${randomUUID()}.webp`))).toBe(true);
    for (const path of ["https://evil.example/a.png", `${randomUUID()}/../secret.png`, `${randomUUID()}/${randomUUID()}.svg`]) {
      expect(valid(image(path))).toBe(false);
    }
  });

  it("drop settings they don't know", () => {
    const parsed = widgetSchema.parse(widget("text", { heading: "Hi", body: "", onClick: "alert(1)" }));
    expect(parsed.config).toEqual({ heading: "Hi", body: "" });
  });

  it("have a limit, and never share an id", () => {
    const one = widget("text", { heading: "", body: "" });
    expect(widgetsSchema.safeParse([one, one]).success).toBe(false);
    const many = Array.from({ length: MAX_WIDGETS + 1 }, () => widget("text", { heading: "", body: "" }));
    expect(widgetsSchema.safeParse(many).success).toBe(false);
    expect(widgetsSchema.safeParse(many.slice(1)).success).toBe(true);
  });

  it("one broken row doesn't take the page down", () => {
    const good = widget("text", { heading: "Still here", body: "" });
    expect(readWidgets([good, { type: "gone" }, null])).toHaveLength(1);
    expect(readWidgets("nonsense")).toEqual([]);
  });
});

describe("videos", () => {
  it.each([
    ["https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3", "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0"],
    ["https://youtu.be/dQw4w9WgXcQ", "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0"],
    ["https://vimeo.com/76979871", "https://player.vimeo.com/video/76979871?autoplay=1&dnt=1"],
    ["https://www.instagram.com/reel/DAbCdEfGhIj/?x=1", "https://www.instagram.com/reel/DAbCdEfGhIj/embed/"],
  ])("rebuilds %s", (url, src) => expect(videoEmbed(url)?.src).toBe(src));

  it.each([
    "https://evil.example/watch?v=dQw4w9WgXcQ",
    "https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ",
    'https://youtu.be/"><script>',
    "https://www.youtube.com/watch?v=short",
    "not a url",
  ])("won't frame %s", (url) => expect(videoEmbed(url)).toBeNull());
});

describe("pasted links", () => {
  it("knows the usual accounts", () => {
    expect(spotLink("instagram.com/kavya.makes")).toMatchObject({ platform: "instagram", title: "Instagram", note: "@kavya.makes" });
    expect(spotLink("https://www.linkedin.com/in/kavya/")).toMatchObject({ platform: "linkedin", note: "kavya" });
    expect(spotLink("https://notinstagram.com/kavya")?.platform).toBeNull();
    expect(spotLink("javascript:alert(1)")).toBeNull();
  });
  it("turns a handle into an address", () => {
    expect(accountUrl("instagram", "@kavya.makes")).toBe("https://www.instagram.com/kavya.makes");
    expect(accountUrl("instagram", "")).toBeNull();
  });
});
