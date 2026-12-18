/** The corpus for the mover list: support-order, hunter, gate, PVC rack and eval prompts, de-duplicated and sorted. Prints a JSON array. */
import { readFileSync } from "node:fs";
const root = process.argv[2];
const J = (f: string) => JSON.parse(readFileSync(root + "/" + f, "utf8"));
const set = new Set<string>();
const add = (x: any) => { if (typeof x === "string") set.add(x); else if (x?.prompt) set.add(x.prompt); };
const so = J("src/lib/yard/supportOrder.prompts.json"); (Array.isArray(so) ? so : so.prompts).forEach(add);
const h = J("evals/hunter-corpus.json"); (Array.isArray(h) ? h : h.prompts ?? Object.values(h).flat()).forEach(add);
J("evals/gate.json").prompts.forEach(add);
const pv = J("evals/pvcRackMovers.prompts.json"); (Array.isArray(pv) ? pv : pv.prompts).forEach(add);
J("evals/prompts.json").prompts.forEach(add);
console.log(JSON.stringify([...set].sort()));
