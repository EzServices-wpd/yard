/**
 * A food surface (a board, tray, or bowl food sits on) is cut from the recipe's own stock.
 * Plywood and framing lumber are that stock only when a part, or the recipe, names them.
 * The plan then names the species the parts were actually cut from.
 */
import { CATALOG_LUMBER_BIND, namedLumberFromPrompt } from "./namedLumberSpecies";

type FoodProject = { id?: string; prompt?: string; name?: string; panels?: { materialId?: string }[] };

/** The same class the plan uses for a food surface. One pattern, recipe mapping and the plan. */
export const FOOD_SURFACE = /\b(?:cutting|chopping|bread|serving|charcuterie|cheese|butcher|pastry)\s+boards?\b|\b(?:butcher\s+block|serving\s+tray|salad\s+bowl|spoon|spatula|rolling\s+pin)\b/i;

/** Sheet goods and framing lumber. A 1× board is not framing. */
export const FRAMING_STOCK = /^(?:plywood-|mdf-|osb-|lumber-[24]x)/;

/** Hardwood boards a food surface is cut from when the recipe names no other stock. */
export const FOOD_BOARD = CATALOG_LUMBER_BIND;

export function foodSurfaceText(prompt: string, title = "", key = ""): boolean {
  return FOOD_SURFACE.test(`${prompt} ${title} ${key.replace(/-/g, " ")}`);
}

/**
 * The prompt the plan reads for a recipe build. Sheet and framing words the parts are not cut from
 * come out, and an unnamed hardwood board is maple, so Buy names the stock the parts use.
 */
export function foodPlanPrompt(project: FoodProject): string {
  const prompt = project.prompt ?? "";
  if (!project.id?.startsWith("recipe-") || !project.panels?.length || !foodSurfaceText(prompt, project.name ?? "")) return prompt;
  const ids = new Set(project.panels.map((p) => p.materialId).filter((id): id is string => !!id));
  const uses = (re: RegExp) => [...ids].some((id) => re.test(id));
  let q = prompt;
  if (!uses(/^plywood-|^mdf-|^osb-/)) q = q.replace(/\b(?:plywood|ply|mdf|osb)\b/gi, " ");
  if (!uses(/^lumber-[24]x/)) q = q.replace(/\b[24]\s*[x×]\s*\d+\b/gi, " ");
  q = q.replace(/\s+/g, " ").trim();
  const hardwood = [...ids].some((id) => id === FOOD_BOARD || /^lumber-1x/.test(id));
  if (hardwood) {
    // A hardwood food board is planned from its species and its name. Other stock words in the prompt (pvc, lego, a sheet
    // the parts are not cut from) would otherwise make the plan read the build as that stock with a maple lining.
    const species = namedLumberFromPrompt(q);
    q = `${species ? species.display.toLowerCase() : "maple"} ${project.name ?? ""}`.trim();
  }
  return q;
}
