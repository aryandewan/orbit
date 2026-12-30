import "server-only";
import { io } from "next/cache";

/** The time of this request. `io` tells Next.js not to bake it into a build. */
export async function requestTime(): Promise<number> {
  await io();
  return Date.now();
}
