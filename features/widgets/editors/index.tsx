"use client";

import { Minus, Plus } from "lucide-react";
import type { ComponentType } from "react";
import { Button } from "@/components/ui/button";
import { SwitchRow } from "@/components/ui/controls";
import { PictureInput } from "@/features/media/components/picture-input";
import { pictureUrl } from "@/features/media/picture-url";
import { platformOf, spotLink } from "../platforms";
import { configSchemas, type JourneyStyle, type WidgetConfig, type WidgetType } from "../schemas";
import { videoEmbed } from "../video";
import { CheckedField, LineField, UrlField, WordsField } from "./fields";
import { LinkList } from "./link-list";
import { StylePicker } from "./style-picker";

export type WidgetEditorProps<T extends WidgetType> = {
  config: WidgetConfig<T>;
  onChange: (config: WidgetConfig<T>) => void;
};

/** The settings for each widget. Every type in the registry must have one. */
export const widgetEditors: { [T in WidgetType]: ComponentType<WidgetEditorProps<T>> } = {
  link: ({ config, onChange }) => (
    <Stack>
      <UrlField label="Address" placeholder="yourshop.com" value={config.url} onChange={(url) => onChange({ ...config, url })} />
      <LineField label="What it says" max={60} value={config.title} onChange={(title) => onChange({ ...config, title })} />
      <LineField label="Small text" max={60} value={config.note} onChange={(note) => onChange({ ...config, note })} />
    </Stack>
  ),

  social: ({ config, onChange }) => (
    <Stack>
      <UrlField
        label="Address of the account"
        placeholder="instagram.com/yourname"
        value={config.url}
        onChange={(url) => {
          const spotted = url ? spotLink(url) : null;
          onChange(spotted?.platform ? { url, title: spotted.title, note: spotted.note } : { ...config, url });
        }}
        hint={
          config.url && !platformOf(config.url)
            ? "Orbit doesn’t know this one. Use “One link” for it instead."
            : "Instagram, YouTube, X, LinkedIn, TikTok, GitHub, Twitch, Facebook, Spotify or Discord."
        }
      />
      <LineField label="Name shown" max={60} value={config.note} onChange={(note) => onChange({ ...config, note })} />
    </Stack>
  ),

  text: ({ config, onChange }) => (
    <Stack>
      <LineField label="Heading" max={80} value={config.heading} onChange={(heading) => onChange({ ...config, heading })} />
      <WordsField label="Words" max={1200} rows={6} value={config.body} onChange={(body) => onChange({ ...config, body })} />
    </Stack>
  ),

  image: ({ config, onChange }) => (
    <Stack>
      <Picture path={config.path} maxSide={1600} onChange={(path) => onChange({ ...config, path })} />
      <LineField
        label="What’s in the picture"
        hint="For people who can’t see it."
        max={200}
        value={config.alt}
        onChange={(alt) => onChange({ ...config, alt })}
      />
      <LineField label="Caption" max={120} value={config.caption} onChange={(caption) => onChange({ ...config, caption })} />
      <UrlField label="Opens" hint="Leave it empty and nothing happens on a tap." placeholder="yourshop.com" value={config.url} onChange={(url) => onChange({ ...config, url })} />
    </Stack>
  ),

  video: ({ config, onChange }) => (
    <Stack>
      <UrlField
        label="Address of the video"
        placeholder="youtube.com/watch?v=…"
        value={config.url}
        onChange={(url) => onChange({ ...config, url })}
        hint={
          config.url && !videoEmbed(config.url)
            ? "Orbit can’t play this one on your page, so it shows as a link."
            : "YouTube, Vimeo and Instagram play on your page. Others open where they live."
        }
      />
      <LineField label="Title" max={100} value={config.title} onChange={(title) => onChange({ ...config, title })} />
    </Stack>
  ),

  project: ({ config, onChange }) => (
    <Stack>
      <LineField label="Name" max={80} value={config.title} onChange={(title) => onChange({ ...config, title })} />
      <WordsField label="What it is" max={300} value={config.summary} onChange={(summary) => onChange({ ...config, summary })} />
      <LineField label="When" placeholder="2026" max={20} value={config.year} onChange={(year) => onChange({ ...config, year })} />
      <Picture path={config.path} maxSide={1600} onChange={(path) => onChange({ ...config, path })} />
      {config.path ? (
        <LineField label="What’s in the picture" hint="For people who can’t see it." max={200} value={config.alt} onChange={(alt) => onChange({ ...config, alt })} />
      ) : null}
      <UrlField label="Opens" placeholder="yourproject.com" value={config.url} onChange={(url) => onChange({ ...config, url })} />
    </Stack>
  ),

  links: ({ config, onChange }) => (
    <Stack>
      <StylePicker
        label="Show them as"
        value={config.display}
        onChange={(display) => onChange({ ...config, display })}
        options={[
          { value: "tiles", label: "Tiles", icon: <path d="M4 5h7v5H4zM13 5h7v5h-7zM4 13h7v5H4zM13 13h7v5h-7z" /> },
          { value: "icons", label: "Icons", icon: <path d="M8 9a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM14.5 9a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM21 9a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM4 16h16" /> },
          { value: "list", label: "List", icon: <path d="M4 7h16M4 12h16M4 17h16" /> },
        ]}
      />
      <LinkList items={config.items} onChange={(items) => onChange({ ...config, items })} />
    </Stack>
  ),

  contact: ({ config, onChange }) => (
    <Stack>
      <LineField label="Heading" max={80} value={config.heading} onChange={(heading) => onChange({ ...config, heading })} />
      <WordsField label="Note" max={160} rows={2} value={config.note} onChange={(note) => onChange({ ...config, note })} />
      <CheckedField
        label="Email"
        type="email"
        inputMode="email"
        schema={configSchemas.contact.shape.email}
        value={config.email}
        hint="Everyone who opens your page can read what you put here."
        onChange={(email) => onChange({ ...config, email })}
      />
      <CheckedField label="Phone" type="tel" inputMode="tel" schema={configSchemas.contact.shape.phone} value={config.phone} onChange={(phone) => onChange({ ...config, phone })} />
      <LineField label="Where you are" placeholder="Lisbon" max={80} value={config.place} onChange={(place) => onChange({ ...config, place })} />
    </Stack>
  ),

  journey: ({ config, onChange }) => {
    const most = config.style === "strip" ? 4 : 6;
    const count = Math.min(config.count, most);
    const set = (part: Partial<WidgetConfig<"journey">>) => onChange({ ...config, ...part });
    return (
      <Stack>
        <StylePicker<JourneyStyle>
          label="Show it as"
          value={config.style}
          onChange={(style) => set({ style, count: style === "strip" ? Math.min(config.count, 4) : config.count })}
          options={[
            { value: "strip", label: "Strip", icon: <path d="M2.5 8h4v7h-4zM7.5 8h4v7h-4zM12.5 8h4v7h-4zM17.5 8h4v7h-4z" /> },
            { value: "fan", label: "Fan", icon: <path d="m4 8.5 4.5-1.2 2.3 8.5-4.5 1.200zM9.7 6.500h4.600v9.500H9.700zM20 8.500l-4.5-1.2-2.3 8.5 4.5 1.200z" /> },
            { value: "latest", label: "Latest", icon: <path d="M5 4.500h14v15H5zM8 16h6" /> },
            { value: "list", label: "List", icon: <path d="M4 5h3v4H4zM4 10.500h3v4H4zM4 16h3v4H4zM10 7h10M10 12.500h10M10 18h10" /> },
          ]}
        />
        {config.style === "strip" || config.style === "list" ? (
          <div className="flex min-h-12 items-center justify-between">
            <span className="font-medium">Episodes shown</span>
            <div className="flex items-center gap-0.5">
              <Button variant="secondary" size="icon" aria-label="Fewer" disabled={count <= 2} onClick={() => set({ count: count - 1 })}>
                <Minus aria-hidden />
              </Button>
              <b role="status" className="w-[1.6em] text-center font-medium tabular-nums">
                {count}
              </b>
              <Button variant="secondary" size="icon" aria-label="More" disabled={count >= most} onClick={() => set({ count: count + 1 })}>
                <Plus aria-hidden />
              </Button>
            </div>
          </div>
        ) : null}
        <div className="border-t border-[#eaeaea] pt-3">
          <SwitchRow label="Episode numbers" checked={config.numbers} onChange={(numbers) => set({ numbers })} />
          <SwitchRow label="Dates" checked={config.dates} onChange={(dates) => set({ dates })} />
          <SwitchRow label="Start from the first" checked={config.fromStart} onChange={(fromStart) => set({ fromStart })} />
        </div>
        <p className="text-small text-muted-foreground">New episodes show up here by themselves.</p>
      </Stack>
    );
  },
};

function Stack({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 gap-[18px]">{children}</div>;
}

export function Picture({ path, maxSide, onChange, label = "picture" }: { path: string | null; maxSide: number; onChange: (path: string | null) => void; label?: string }) {
  return (
    <PictureInput
      label={path ? "Change it" : `Choose a ${label}`}
      maxSide={maxSide}
      onUploaded={onChange}
      onRemove={path ? () => onChange(null) : undefined}
      preview={
        path ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={pictureUrl(path)} alt="" className="size-[84px] rounded-[14px] object-cover" />
        ) : undefined
      }
    />
  );
}
