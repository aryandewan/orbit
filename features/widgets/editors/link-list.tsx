"use client";

import { ArrowDown, ArrowUp, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { displayHost } from "@/lib/security/urls";
import { platformOf, spotLink } from "../platforms";
import { PlatformIcon } from "../renderers/icons";
import type { LinkItem } from "../schemas";

const MAX = 24;
const swap = (items: readonly LinkItem[], index: number, step: -1 | 1) => {
  const next = [...items];
  [next[index], next[index + step]] = [next[index + step], next[index]];
  return next;
};

export function LinkList({ items, onChange }: { items: LinkItem[]; onChange: (items: LinkItem[]) => void }) {
  const [text, setText] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  function add() {
    if (!text.trim()) return setMessage("Paste a link first.");
    const spotted = spotLink(text);
    if (!spotted) return setMessage("That doesn’t look like a link. Try one with a dot in it.");
    if (items.length >= MAX) return setMessage("That’s as many links as one block can hold.");
    onChange([...items, { id: crypto.randomUUID().slice(0, 8), url: spotted.url, title: spotted.title.slice(0, 60), note: spotted.note.slice(0, 60) }]);
    setText("");
    setMessage(`Added ${spotted.title}.`);
  }

  return (
    <div>
      <ul>
        {items.map((item, index) => {
          const name = item.title || displayHost(item.url);
          const set = (part: Partial<LinkItem>) => onChange(items.map((other) => (other.id === item.id ? { ...other, ...part } : other)));
          return (
            <li key={item.id} className="flex min-h-[68px] items-center gap-3 border-[#eaeaea] py-1.5 not-first:border-t">
              <span aria-hidden className="grid size-[42px] shrink-0 place-items-center rounded-xl bg-muted [&_svg]:size-5">
                <PlatformIcon platform={platformOf(item.url) ?? "web"} />
              </span>
              <div className="min-w-0 flex-1">
                <input
                  aria-label={`Name for ${displayHost(item.url)}`}
                  value={item.title}
                  maxLength={60}
                  placeholder={displayHost(item.url)}
                  onChange={(event) => set({ title: event.target.value })}
                  className="-ml-1.5 h-7 w-full rounded-[7px] bg-transparent px-1.5 font-medium hover:bg-muted"
                />
                <input
                  aria-label={`Small text for ${name}`}
                  value={item.note}
                  maxLength={60}
                  placeholder="Small text"
                  onChange={(event) => set({ note: event.target.value })}
                  className="-ml-1.5 h-6 w-full rounded-[7px] bg-transparent px-1.5 text-small text-muted-foreground hover:bg-muted"
                />
              </div>
              <div className="flex shrink-0">
                <Button variant="ghost" size="icon" className="w-9" disabled={index === 0} aria-label={`Move ${name} up`} onClick={() => onChange(swap(items, index, -1))}>
                  <ArrowUp aria-hidden />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="w-9"
                  disabled={index === items.length - 1}
                  aria-label={`Move ${name} down`}
                  onClick={() => onChange(swap(items, index, 1))}
                >
                  <ArrowDown aria-hidden />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="w-9"
                  aria-label={`Remove ${name}`}
                  onClick={() => {
                    onChange(items.filter((other) => other.id !== item.id));
                    setMessage(`Removed ${name}.`);
                  }}
                >
                  <X aria-hidden />
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          add();
        }}
      >
        <Input
          aria-label="Paste a link"
          placeholder="Paste a link"
          value={text}
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          onChange={(event) => setText(event.target.value)}
          className="h-[46px] rounded-xl"
        />
        <Button type="submit" variant="secondary">
          Add
        </Button>
      </form>
      <p role="status" className="mt-2 text-small text-muted-foreground">
        {message ?? "Orbit spots Instagram, YouTube, X and LinkedIn by itself."}
      </p>
    </div>
  );
}
