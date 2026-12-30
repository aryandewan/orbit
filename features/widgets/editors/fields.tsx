"use client";

import { useState, type ReactNode } from "react";
import type { z } from "zod";
import { Field, Input, Textarea } from "@/components/ui/field";
import { httpUrlSchema } from "@/lib/security/urls";

type Common = { label: string; value: string; onChange: (value: string) => void; hint?: ReactNode; max: number; placeholder?: string };

export function LineField({ label, value, onChange, hint, max, placeholder }: Common) {
  return (
    <Field label={label} hint={hint}>
      {(control) => <Input {...control} value={value} maxLength={max} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />}
    </Field>
  );
}

export function WordsField({ label, value, onChange, hint, max, placeholder, rows = 3 }: Common & { rows?: number }) {
  return (
    <Field label={label} hint={hint}>
      {(control) => (
        <Textarea {...control} rows={rows} value={value} maxLength={max} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
      )}
    </Field>
  );
}

/**
 * For values that can be wrong, like an address. What someone types stays in
 * the box; the page only ever gets it once it makes sense.
 */
export function CheckedField({
  label,
  value,
  onChange,
  hint,
  schema,
  placeholder,
  type = "text",
  inputMode,
}: Omit<Common, "max"> & { schema: z.ZodType<string>; type?: "text" | "email" | "tel"; inputMode?: "url" | "email" | "tel" }) {
  const [text, setText] = useState(value);
  const [left, setLeft] = useState(false);
  const parsed = text.trim() === "" ? null : schema.safeParse(text);
  const error = left && parsed && !parsed.success ? parsed.error.issues[0]?.message : undefined;
  return (
    <Field label={label} hint={hint} error={error}>
      {(control) => (
        <Input
          {...control}
          type={type}
          inputMode={inputMode}
          value={text}
          placeholder={placeholder}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={2000}
          onChange={(event) => {
            const next = event.target.value;
            setText(next);
            setLeft(false);
            const result = next.trim() === "" ? null : schema.safeParse(next);
            onChange(result?.success ? result.data : "");
          }}
          onBlur={() => setLeft(true)}
        />
      )}
    </Field>
  );
}

export function UrlField(props: Omit<Common, "max">) {
  return <CheckedField {...props} schema={httpUrlSchema} inputMode="url" />;
}
