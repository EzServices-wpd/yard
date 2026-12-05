import { formatSize, type Dims } from "./ideas/size";

/** A plan page's <title> and meta description, built from its own data (no per-slug copy). Title: compact W × D × H size. */
export function planHead(page: { name: string; blurb: string }, overall: Dims, pieces: number): { title: string; desc: string } {
  const tail = `3D model, ${pieces} cut pieces, Buy list and steps.`;
  const full = `${page.blurb} Free plan: ${tail}`;
  return { title: `${page.name} plan, ${formatSize(overall).text} · Yard`, desc: full.length <= 155 ? full : `${page.blurb} ${tail}` };
}
