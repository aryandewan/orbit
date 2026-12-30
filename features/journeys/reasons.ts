import { z } from "zod";
import type { Reason } from "./detection/types";

const reasonsSchema = z.array(z.looseObject({ code: z.string() }));

/** Reasons are stored as JSON. Unknown ones are skipped by the wording below. */
export function readReasons(value: unknown): Reason[] {
  return (reasonsSchema.safeParse(value).data ?? []) as unknown as Reason[];
}

const quoted = (name: string) => `“${name}”`;

/** Why a group of Reels looks like a series, in plain words. */
export function explainSeries(reasons: readonly Reason[]): string[] {
  return reasons.flatMap((reason) => {
    switch (reason.code) {
      case "numbers_in_order":
        return `They count up from ${reason.label} ${reason.from} to ${reason.label} ${reason.to}`;
      case "same_name":
        return `The captions mention ${quoted(reason.name)}`;
      case "same_opening":
        return `The captions start with ${quoted(reason.name)}`;
      case "steady_rhythm":
        return reason.days <= 1 ? "You posted them about once a day" : `You posted one about every ${reason.days} days`;
      case "only_numbers":
        return "Only the numbers match, so check that these belong together";
      default:
        return [];
    }
  });
}

/** Why one Reel was put with a series. The first reason says the most. */
export function explainReel(reasons: readonly Reason[]): string {
  const parts = reasons.flatMap((reason) => {
    switch (reason.code) {
      case "name_opens_caption":
        return "starts with the series name";
      case "name_in_caption":
        return "mentions the series name";
      case "name_in_hashtag":
        return "uses the series hashtag";
      case "name_almost":
        return "has almost the same name";
      case "number_fits":
        return `${reason.label} ${reason.number} fits the order`;
      case "number_out_of_place":
        return `${reason.label} ${reason.number} doesn’t fit its date`;
      case "same_total":
        return `counts out of ${reason.total}`;
      case "shared_hashtag":
        return `uses #${reason.tag}`;
      case "no_number":
        return "has no number";
      default:
        return [];
    }
  });
  const text = parts.slice(0, 3).join(", ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}
