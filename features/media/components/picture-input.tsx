"use client";

import { unstable_rethrow } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ErrorNote } from "@/components/ui/field";
import { uploadPicture } from "../actions";
import { shrinkPicture } from "../resize";

/** Picks a picture, makes it smaller, and uploads it. */
export function PictureInput({
  label,
  maxSide,
  onUploaded,
  onRemove,
  preview,
}: {
  label: string;
  maxSide: number;
  onUploaded: (path: string) => void;
  onRemove?: () => void;
  preview?: ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function take(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setProblem(null);
    try {
      let small: Blob;
      try {
        small = await shrinkPicture(file, maxSide);
      } catch {
        setProblem("Orbit can't open that file. Try a JPEG, PNG or WebP picture.");
        return;
      }
      const form = new FormData();
      form.set("file", new File([small], "picture", { type: small.type }));
      const result = await uploadPicture(form);
      if (result.ok) onUploaded(result.data.path);
      else setProblem(result.message);
    } catch (error) {
      unstable_rethrow(error);
      setProblem(navigator.onLine ? "The upload didn't finish. Try again." : "You're offline. Try again when you're back.");
    } finally {
      setBusy(false);
      // So that choosing the same file again counts as a change.
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="grid grid-cols-1 gap-2.5">
      <div className="flex flex-wrap items-center gap-3.5">
        {preview}
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" size="sm" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? "Uploading…" : label}
          </Button>
          {onRemove ? (
            <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={onRemove}>
              Remove
            </Button>
          ) : null}
        </div>
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/gif"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(event) => void take(event.target.files?.[0])}
        />
      </div>
      {problem ? <ErrorNote>{problem}</ErrorNote> : null}
    </div>
  );
}
