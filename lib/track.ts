// Product events for the learning loop (see docs/LEAN.md): which views lead to a brief.
import { track as vercelTrack } from "@vercel/analytics";

export function track(name: string, props?: Record<string, string | number | boolean>) {
  try {
    vercelTrack(name, props);
  } catch {
    // analytics must never break the page
  }
}
