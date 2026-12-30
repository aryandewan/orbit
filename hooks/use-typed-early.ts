import { useEffectEvent, useLayoutEffect, type RefObject } from "react";

/**
 * People and password managers can fill a field in before the page's scripts
 * have arrived. React would put its own empty value back, so this takes over
 * what is already there, once, when the field comes alive.
 */
export function useTypedEarly<T extends HTMLInputElement | HTMLTextAreaElement>(
  field: RefObject<T | null>,
  value: unknown,
  adopt: (field: T) => void,
) {
  const check = useEffectEvent(() => {
    const element = field.current;
    if (element && typeof value === "string" && element.value !== value) adopt(element);
  });
  useLayoutEffect(() => check(), []);
}
