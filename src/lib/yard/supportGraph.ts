/**
 * What each part really rests on, read from the model's geometry (not from its name).
 *
 * A part whose underside is at the floor can rest on the floor. Parts that meet, or that already
 * fasten, are one assembly: exactly one of them is the root (the part the most others wait on,
 * then the most contacts, then size, then height, then id), and every other floor part is fastened
 * to the neighbor that leads back to that root. A part joined to an earlier part is never itself a root.
 * A flat span between two uprights hangs on those end supports. Otherwise a part rests on the parts
 * whose top face meets its underside; failing that, on the lower parts it is fastened against (side
 * contact). Doors hang on the box sides, drawer fronts on their drawer boxes, drawer boxes on the box
 * sides. Stick members rest on the members that share their lower end.
 */
import { rotorChain } from "./solids";
import { panelWorldCorners } from "./geometry";
import { EMBED_IN, embeddedGaps, panelStockThickness, plainBox as plainBoxPart } from "./modelJoints";
import type { Panel, YardInstance, YardProject } from "./types";
import { doorHingesLeft } from "./operateFaces";

export type How = "floor" | "rests" | "side" | "hinges" | "front" | "slides";
export type SupportInfo = { key: string; name: string; how: How; on: string[] };

type Box = { min: [number, number, number]; max: [number, number, number] };

function boxOf(p: Panel): Box {
  const c = panelWorldCorners(p);
  return {
    min: [Math.min(...c.map((q) => q.x)), Math.min(...c.map((q) => q.y)), Math.min(...c.map((q) => q.z))],
    max: [Math.max(...c.map((q) => q.x)), Math.max(...c.map((q) => q.y)), Math.max(...c.map((q) => q.z))],
  };
}

const overlap = (A: Box, B: Box, k: number) => Math.min(A.max[k], B.max[k]) - Math.max(A.min[k], B.min[k]);
const gapOn = (A: Box, B: Box, k: number) => Math.max(A.min[k], B.min[k]) - Math.min(A.max[k], B.max[k]);
const dist = (A: Box, B: Box) => Math.hypot(...[0, 1, 2].map((k) => Math.max(0, gapOn(A, B, k))));

export const isDrawerFront = (p: Panel) => /drawer front|false front/i.test(p.name);

const isCaster = (p: Panel) => (p.materialId === "hardware" && /^Caster \d+$/.test(p.name)) || /^Foot \d+$/.test(p.name) || /^Stand leg \d+$/.test(p.name);

export function panelSupports(panels: Panel[], wall = false): Map<string, SupportInfo> {
  // C13: casters screw under the piece last. The piece is built as it stands on its own bottom; each caster
  // is then fastened to the part right above it, so it is never "the base the next parts fasten to".
  const casters = panels.filter(isCaster);
  if (casters.length && casters.length < panels.length) {
    const rest = panels.filter((p) => !isCaster(p));
    const lift = Math.min(...rest.map((p) => boxOf(p).min[1]));
    const out = panelSupports(rest.map((p) => ({ ...p, position: { ...p.position, y: p.position.y - lift } })), wall);
    for (const c of casters) {
      const C = boxOf(c);
      const host = rest
        .filter((q) => overlap(C, boxOf(q), 0) > 0 && overlap(C, boxOf(q), 2) > 0 && boxOf(q).min[1] >= C.max[1] - 0.1)
        .sort((a, b) => boxOf(a).min[1] - boxOf(b).min[1])[0] ?? rest.slice().sort((a, b) => dist(C, boxOf(a)) - dist(C, boxOf(b)))[0];
      out.set(c.id, { key: c.id, name: c.name, how: "side", on: host ? [host.id] : [] });
    }
    return out;
  }
  const boxes = new Map(panels.map((p) => [p.id, boxOf(p)]));
  const out = new Map<string, SupportInfo>();
  const structural = panels.filter((q) => q.type !== "door" && !isDrawerFront(q));
  const vertical = (q: Panel) => {
    const b = boxes.get(q.id)!;
    return b.max[1] - b.min[1] > Math.max(b.max[0] - b.min[0], 0.8) && q.type !== "door" && q.type !== "drawer" && !isDrawerFront(q);
  };
  for (const p of panels) {
    const A = boxes.get(p.id)!;
    const near = (pool: Panel[], n = 2) =>
      pool
        .filter((q) => q.id !== p.id)
        .sort((x, y) => dist(A, boxes.get(x.id)!) - dist(A, boxes.get(y.id)!))
        .slice(0, n)
        .map((q) => q.id);
    // Engine rule (F7): a hinged part hangs on what its hinges name; it never takes a screw into anything.
    if (p.name === "Sliding door") {
      out.set(p.id, { key: p.id, name: p.name, how: "slides", on: near(panels.filter(vertical), 1) });
      continue;
    }
    if (p.hinged && panels.some((q) => q.id === p.hinged!.to)) {
      out.set(p.id, { key: p.id, name: p.name, how: "hinges", on: [p.hinged.to] });
      continue;
    }
    if (p.type === "door") {
      const edge = doorHingesLeft(p) ? A.min[0] : A.max[0];
      const side = panels.filter(vertical).sort((x, y) => Math.abs((boxes.get(x.id)!.min[0] + boxes.get(x.id)!.max[0]) / 2 - edge) - Math.abs((boxes.get(y.id)!.min[0] + boxes.get(y.id)!.max[0]) / 2 - edge));
      out.set(p.id, { key: p.id, name: p.name, how: "hinges", on: side.slice(0, 1).map((q) => q.id) });
      continue;
    }
    if (isDrawerFront(p)) {
      const box = /\bdrawer front\b/i.test(p.name) ? near(panels.filter((q) => q.type === "drawer"), 1) : [];
      out.set(p.id, { key: p.id, name: p.name, how: box.length ? "front" : "side", on: box.length ? box : near(structural, 1) });
      continue;
    }
    if (p.type === "drawer") {
      out.set(p.id, { key: p.id, name: p.name, how: "slides", on: near(panels.filter(vertical), 2) });
      continue;
    }
    if (A.min[1] <= 0.1) {
      // A board laid face-on across two or more rails (gate or fence pickets) fastens to them, even where its foot meets the floor.
      const e = [0, 1, 2].map((k) => A.max[k] - A.min[k]);
      const thin = e.indexOf(Math.min(...e));
      const long = e.indexOf(Math.max(...e));
      const rails = p.type === "rail" || p.type === "upright" || e[thin] * 3 > e[long] ? [] : structural.filter((q) => {
        if (q.id === p.id || q.type !== "rail") return false;
        const B = boxes.get(q.id)!;
        return Math.abs(gapOn(A, B, thin)) <= 0.1 && [0, 1, 2].filter((k) => k !== thin).every((k) => overlap(A, B, k) >= 0.25);
      });
      const spans = rails.length >= 2 && [0, 1].every((end) => rails.some((q) => {
        const B = boxes.get(q.id)!;
        return end === 0 ? B.min[long] <= A.min[long] + 0.25 * e[long] : B.max[long] >= A.max[long] - 0.25 * e[long];
      }));
      if (spans) {
        out.set(p.id, { key: p.id, name: p.name, how: "side", on: rails.map((q) => q.id) });
        continue;
      }
      out.set(p.id, { key: p.id, name: p.name, how: "floor", on: [] });
      continue;
    }
    const others = structural.filter((q) => q.id !== p.id && q.type !== "drawer");
    // A flat span fastened between two uprights (a top, bottom, seat or fixed shelf) is carried by those
    // end supports, whatever sits under its middle (a divider, a kick strip) — they fasten to it later.
    const ext = [0, 1, 2].map((k) => A.max[k] - A.min[k]);
    // So is a rail on edge fastened between two uprights along its own length (a gate's top rail, a table
    // apron, a bed's side rail): the posts at its ends carry it, whatever it later meets along its face.
    const flat = ext[1] <= Math.min(ext[0], ext[2]);
    const la = flat || ext[0] >= ext[2] ? 0 : 2;
    const oa = la === 0 ? 2 : 0;
    if (flat || (p.type === "rail" && ext[la] >= Math.max(ext[1], ext[oa]))) {
      const endOn = (side: 0 | 1) =>
        others.filter((q) => {
          if (!vertical(q)) return false;
          const B = boxes.get(q.id)!;
          // Wall boards at a rail's ends (or grazing a span's end at an edge) are skin fastened later, never what carries it.
          if (q.type === "side" && (!flat || overlap(A, B, oa) <= 0.05)) return false;
          const meets = side === 0 ? Math.abs(B.max[la] - A.min[la]) <= 0.1 : Math.abs(B.min[la] - A.max[la]) <= 0.1;
          // A rail may sit just inside the post's face (an apron on the leg's inner face): edge contact counts.
          return meets && overlap(A, B, 1) >= ext[1] - 0.05 && overlap(A, B, oa) >= (flat ? 0.5 * ext[oa] : -0.1);
        });
      const [l, r] = [endOn(0), endOn(1)];
      if (l.length && r.length) {
        // A rail between its posts that also sits on parts below it (a stretcher on a frame's feet) rests on them
        // too: when the posts are screwed to its face it goes first, so it is never left hanging on nothing.
        const seat = p.type === "rail" && !flat ? others.filter((q) => {
          const B = boxes.get(q.id)!;
          return !l.includes(q) && !r.includes(q) && Math.abs(B.max[1] - A.min[1]) <= 0.1 && overlap(A, B, 0) >= 0.25 && overlap(A, B, 2) >= 0.25;
        }) : [];
        // A part goes in after what supports it. A ledger under a flat span's end (a floor cleat running along the
        // wall) bears that span, so the span waits for it. A part under the span that runs across it
        // between the ends (a kick strip) or sits under its middle (a divider) still fastens on later.
        const ledger = flat
          ? others.filter((q) => {
              if (l.includes(q) || r.includes(q)) return false;
              const B = boxes.get(q.id)!;
              if (Math.abs(B.max[1] - A.min[1]) > 0.1 || overlap(A, B, 0) < 0.25 || overlap(A, B, 2) < 0.25) return false;
              const e = [0, 1, 2].map((k) => B.max[k] - B.min[k]);
              // A ledger lies along the wall: its own length runs crosswise to the span. A post or slat
              // standing under the span's end (a grille slat, a cubby divider) only meets it.
              if (e[oa] < e[la] || e[oa] < e[1]) return false;
              // The ledger's outer face is at the span's end. A board may overhang it by under 1/4"
              // (a 60" bench floor). A bay divider sits a slot in from the end and still fastens later;
              // a base that runs on past the end (a foot the span's end only grazes) is not under it.
              return Math.abs(B.min[la] - A.min[la]) <= 0.25 || Math.abs(B.max[la] - A.max[la]) <= 0.25;
            })
          : [];
        out.set(p.id, { key: p.id, name: p.name, how: "side", on: [...l, ...r, ...seat, ...ledger].map((q) => q.id) });
        continue;
      }
    }
    // A flat panel notched around posts that run up through it (a raised coop floor on its legs) hangs on
    // those posts, not on the walls that later stand on it.
    if (flat) {
      const through = others.filter((q) => {
        // A sloped part's box is not its shape (a splayed leg): only true posts count.
        if (!vertical(q) || q.polygon) return false;
        const B = boxes.get(q.id)!;
        return B.min[1] < A.min[1] - 0.1 && B.max[1] > A.max[1] + 0.1 && overlap(A, B, 0) > 0.1 && overlap(A, B, 2) > 0.1;
      });
      if (through.length >= 2) {
        out.set(p.id, { key: p.id, name: p.name, how: "side", on: through.map((q) => q.id) });
        continue;
      }
    }
    const rests = others.filter((q) => {
      const B = boxes.get(q.id)!;
      return Math.abs(B.max[1] - A.min[1]) <= 0.1 && overlap(A, B, 0) >= 0.25 && overlap(A, B, 2) >= 0.25;
    });
    if (rests.length) {
      // A post standing beside a rail on the same support is screwed to that rail's face: the rail goes first.
      const railed = vertical(p)
        ? others.filter((q) => {
            const B = boxes.get(q.id)!;
            return q.type === "rail" && !vertical(q) && Math.abs(B.min[1] - A.min[1]) <= 0.1 && dist(A, B) <= 0.1 && overlap(A, B, 1) > 0;
          })
        : [];
      out.set(p.id, { key: p.id, name: p.name, how: "rests", on: [...rests, ...railed].map((q) => q.id) });
      continue;
    }
    // A face (touching, or let in up to an inch). A deeper bury is added after this, so it
    // does not replace a face the part already meets.
    const touching = others.filter((q) => faceContact(A, boxes.get(q.id)!));
    const lower = touching.filter((q) => boxes.get(q.id)!.min[1] < A.min[1] - 0.01);
    // A part that sits on top of this one is never what holds it up.
    const below = touching.filter((q) => boxes.get(q.id)!.min[1] < A.max[1] - 0.1);
    // A board laid face-on across a frame (gate boards over their rails) reaches both ends of its long
    // axis; it fastens to every frame part it crosses, so it goes on after all of them.
    const thin = ext.indexOf(Math.min(...ext));
    const long = ext.indexOf(Math.max(...ext));
    const faceOn = touching.filter((q) => gapOn(A, boxes.get(q.id)!, thin) >= -0.1);
    const reach = (end: 0 | 1) =>
      faceOn.some((q) => {
        const B = boxes.get(q.id)!;
        return end === 0 ? B.min[long] <= A.min[long] + 0.25 * ext[long] : B.max[long] >= A.max[long] - 0.25 * ext[long];
      });
    const skin = p.type !== "rail" && p.type !== "upright" && faceOn.length >= 2 && ext[thin] * 3 <= ext[long] && reach(0) && reach(1);
    const on = skin ? faceOn : lower.length ? lower : below.length ? below : touching.length ? touching : near(others, 1).map((id) => others.find((q) => q.id === id)!);
    out.set(p.id, { key: p.id, name: p.name, how: "side", on: on.map((q) => (typeof q === "string" ? q : q.id)) });
  }
  // A corner board let down over two walls (a sandbox seat) is carried by every wall it covers, not only
  // the nearest one. Otherwise it is placed as soon as that one wall is up, before the other wall it spans.
  for (const p of panels) {
    const info = out.get(p.id);
    if (!info || info.on.length >= 2 || info.how === "floor" || info.how === "hinges" || info.how === "slides" || info.how === "front") continue;
    const A = boxes.get(p.id)!;
    const ext = [0, 1, 2].map((k) => A.max[k] - A.min[k]);
    if (ext[1] > Math.min(ext[0], ext[2])) continue;
    const carriers = structural.filter((q) => {
      if (q.id === p.id) return false;
      const B = boxes.get(q.id)!;
      const hx = B.max[0] - B.min[0], hy = B.max[1] - B.min[1], hz = B.max[2] - B.min[2];
      // A wall standing on edge: tall compared with its thickness. A wide wall is still a wall.
      if (hy <= Math.min(hx, hz) * 2) return false;
      const yOver = Math.min(A.max[1], B.max[1]) - Math.max(A.min[1], B.min[1]);
      if (yOver < 0.25 || overlap(A, B, 0) < 0.25 || overlap(A, B, 2) < 0.25) return false;
      return A.max[1] >= B.max[1] - 0.15 || Math.abs(A.min[1] - B.max[1]) <= 0.15;
    }).map((q) => q.id);
    if (carriers.length < 2) continue;
    out.set(p.id, { ...info, how: info.how === "rests" ? "rests" : "side", on: [...new Set([...info.on, ...carriers])] });
  }
  // A batten or cleat that only ties boards together fastens across them: the boards go first, so a board
  // and its batten never wait on each other.
  const isTie = (p: Panel) => p.type === "cleat" || /\b(?:batten|cleat)s?\b/i.test(p.name);
  for (const p of panels) {
    const info = out.get(p.id);
    if (!info || isTie(p)) continue;
    const mutual = info.on.filter((k) => {
      const q = panels.find((x) => x.id === k);
      return q && isTie(q) && out.get(k)?.on.includes(p.id);
    });
    if (mutual.length) out.set(p.id, { ...info, on: info.on.filter((k) => !mutual.includes(k)) });
  }
  // A built-up door or lid (slats or boards on battens, named "Door 2 slat 3", "Lid batten") is its own
  // leaf: its battens hang on hinges from the one frame part the leaf swings on, and its slats fasten to
  // those battens, never to the posts or rails the closed leaf sits against.
  const leafOf = (p: Panel) => p.name.match(/^((?:door|lid)(?:\s+\d+)?)\s+(?:\w+\s+)?(?:slat|board|batten|cleat)s?\b/i)?.[1].toLowerCase() ?? null;
  const leaves = new Map<string, Panel[]>();
  for (const p of panels) {
    const k = leafOf(p);
    if (k) leaves.set(k, [...(leaves.get(k) ?? []), p]);
  }
  const frame = panels.filter((q) => !leafOf(q) && q.type !== "door" && q.type !== "drawer" && !isDrawerFront(q));
  for (const members of leaves.values()) {
    const ties = members.filter(isTie);
    if (!ties.length || !frame.length) continue;
    const A = boxes.get(ties[0].id)!;
    const hinge = [...frame].sort((x, y) => dist(A, boxes.get(x.id)!) - dist(A, boxes.get(y.id)!))[0];
    // Battens at the hinge line carry the straps; a batten across the far edge fastens over the boards.
    const H = boxes.get(hinge.id)!;
    const hung = ties.filter((t) => dist(boxes.get(t.id)!, H) <= 1);
    const boards = members.filter((m) => !isTie(m));
    for (const t of hung) out.set(t.id, { key: t.id, name: t.name, how: "hinges", on: [hinge.id] });
    for (const m of boards) {
      const M = boxes.get(m.id)!;
      const crossed = hung.filter((t) => dist(M, boxes.get(t.id)!) <= 0.1);
      out.set(m.id, { key: m.id, name: m.name, how: "side", on: (crossed.length ? crossed : hung).map((t) => t.id) });
    }
    for (const t of ties.filter((x) => !hung.includes(x))) {
      const T = boxes.get(t.id)!;
      const crossed = boards.filter((m) => dist(T, boxes.get(m.id)!) <= 0.1);
      out.set(t.id, { key: t.id, name: t.name, how: "side", on: (crossed.length ? crossed : boards).map((m) => m.id) });
    }
  }
  // One root per joined assembly, after every other rule has named what a part hangs or rests on.
  // A wall-hung piece is laid on the bench and hung: the wall holds it, so its starts stay as they are.
  if (!wall) oneRootPerAssembly(out, panels, boxes);
  // A plain box buried in another (overlap deeper than an inch on every axis) is a joint: a lap,
  // a notch, a rail or stretcher inside a leg. The face test stops at an inch, so a rail buried
  // in one leg and meeting another on a face kept only the face. Buried hosts are supports too.
  // A face it already meets stays. Done after the assembly root is chosen.
  for (const p of panels) {
    const info = out.get(p.id);
    if (!info || info.how === "floor" || info.how === "hinges" || !plainBox(p)) continue;
    const A = boxes.get(p.id)!;
    const hosts = structural.filter((q) => {
      if (q.id === p.id || !plainBox(q)) return false;
      const B = boxes.get(q.id)!;
      const gaps = [0, 1, 2].map((k) => gapOn(A, B, k));
      if (!embeddedGaps(gaps)) return false;
      return B.min[1] < A.max[1] - 0.1;
    }).map((q) => q.id);
    const missing = hosts.filter((id) => !info.on.includes(id));
    if (!missing.length) continue;
    out.set(p.id, { ...info, on: [...info.on, ...missing] });
  }
  return acyclic(out, panels, boxes);
}

/** Parts that fasten to the carcase. A door, a drawer front, or a piece of hardware hangs on its own rule. */
function joinsAssembly(p: Panel): boolean {
  return p.type !== "door" && !isDrawerFront(p) && p.materialId !== "hardware" && !/\bhinge/i.test(p.name);
}

/** A face too thin for a screw. Making it a joint would buy glue; left on the floor, it does not. */
function screwShy(p: Panel): boolean {
  const t = Math.min(p.size.width, p.size.height, p.size.depth);
  return !/\bback\b/i.test(p.name) && (t < 0.5 || (t < 0.7 && t < panelStockThickness(p) - 0.05));
}

/** A box that is the part. A polygon, a strut or a cone is a shape drawn inside a larger box. */
function plainBox(p: Panel): boolean {
  return plainBoxPart(p);
}

/** Boxes meet on a face (touching, or let in up to an inch) and overlap on the other two axes. */
function faceContact(A: Box, B: Box): boolean {
  const gaps = [0, 1, 2].map((k) => gapOn(A, B, k));
  const axis = gaps.indexOf(Math.max(...gaps));
  if (gaps[axis] > 0.1 || gaps[axis] < -EMBED_IN) return false;
  return [0, 1, 2].filter((k) => k !== axis).every((k) => -gaps[k] >= 0.25);
}

/**
 * One floor start per connected component of the contact and fastening graph. Posts, rails, boards
 * and an inset bottom are one assembly when they meet or already fasten, whatever their stock or part type. The root is the
 * floor part the most others already wait on, then the one with the most neighbors off the floor,
 * then the most contacts, the largest, the lowest, then the id. Every other floor part fastens to a
 * floor neighbor it meets, never to a part that spans it. A pair that only meets each other, with a
 * rail between that pair and the rest, still shares one start: the rail keeps both ends. A part that sits on this one is
 * not that neighbor. A case stood on uprights keeps its starts. Pieces that never meet stay separate
 * starts. A part outside the component (a door, a drawer front) that hangs on one member leaves the
 * members as they are: it names only that member.
 */
function oneRootPerAssembly(out: Map<string, SupportInfo>, panels: Panel[], boxes: Map<string, Box>): void {
  const parts = panels.filter((p) => joinsAssembly(p) && out.has(p.id));
  const adj = new Map<string, string[]>(parts.map((p) => [p.id, []]));
  for (let i = 0; i < parts.length; i++) {
    for (let j = i + 1; j < parts.length; j++) {
      const a = parts[i].id, b = parts[j].id;
      const declared = parts[i].joints?.some((x) => x.with === b) || parts[j].joints?.some((x) => x.with === a);
      if (!declared && !faceContact(boxes.get(a)!, boxes.get(b)!)) continue;
      adj.get(a)!.push(b);
      adj.get(b)!.push(a);
    }
  }
  // A rail between two posts, or a board on their faces, is already a joint in the support graph
  // even when the boxes only meet on an edge. That joint is the same assembly.
  for (const p of parts) {
    for (const n of out.get(p.id)?.on ?? []) {
      if (!adj.has(n) || adj.get(p.id)!.includes(n)) continue;
      adj.get(p.id)!.push(n);
      adj.get(n)!.push(p.id);
    }
  }
  const vol = (id: string) => {
    const b = boxes.get(id)!;
    return (b.max[0] - b.min[0]) * (b.max[1] - b.min[1]) * (b.max[2] - b.min[2]);
  };
  const reaches = (from: string, to: string) => {
    const walk = new Set<string>();
    const s = [from];
    while (s.length) {
      const x = s.pop()!;
      if (x === to) return true;
      if (walk.has(x)) continue;
      walk.add(x);
      for (const n of out.get(x)?.on ?? []) s.push(n);
    }
    return false;
  };
  const sitsOn = (carrier: string, other: string) => {
    const self = boxes.get(carrier)!, top = boxes.get(other)!;
    return Math.abs(self.max[1] - top.min[1]) <= 0.1 && overlap(self, top, 0) >= 0.25 && overlap(self, top, 2) >= 0.25;
  };
  const byId = new Map(panels.map((p) => [p.id, p]));
  const seen = new Set<string>();
  for (const start of parts) {
    if (seen.has(start.id)) continue;
    const comp: string[] = [];
    const stack = [start.id];
    while (stack.length) {
      const id = stack.pop()!;
      if (seen.has(id)) continue;
      seen.add(id);
      comp.push(id);
      for (const n of adj.get(id) ?? []) if (!seen.has(n)) stack.push(n);
    }
    const floors = comp.filter((id) => out.get(id)?.how === "floor");
    // A case already stands on its uprights: the box recipe stands them together and counts their
    // screws in that step. Rewriting one of its members splits that step, so a case keeps its starts.
    if (floors.length <= 1 || comp.some((id) => byId.get(id)?.type === "upright")) continue;
    // A door or a drawer front hangs on one member and is not in this contact component. Collapsing
    // the members would stand that part before the other members it spans.
    const inComp = new Set(comp);
    if ([...out.values()].some((info) => !inComp.has(info.key) && (info.on ?? []).some((s) => inComp.has(s)))) continue;
    const used = new Map<string, number>();
    for (const id of comp) for (const s of out.get(id)?.on ?? []) used.set(s, (used.get(s) ?? 0) + 1);
    const nonFloorNeighbors = (id: string) => (adj.get(id) ?? []).filter((n) => out.get(n)?.how !== "floor").length;
    const rank = (a: string, b: string) =>
      (used.get(b) ?? 0) - (used.get(a) ?? 0) ||
      nonFloorNeighbors(b) - nonFloorNeighbors(a) ||
      (adj.get(b)?.length ?? 0) - (adj.get(a)?.length ?? 0) ||
      vol(b) - vol(a) ||
      boxes.get(a)!.min[1] - boxes.get(b)!.min[1] ||
      (a < b ? -1 : a > b ? 1 : 0);
    const root = [...floors].sort(rank)[0];
    const dist = new Map<string, number>([[root, 0]]);
    const dq = [root];
    while (dq.length) {
      const cur = dq.shift()!;
      for (const n of adj.get(cur) ?? []) {
        if (dist.has(n)) continue;
        dist.set(n, dist.get(cur)! + 1);
        dq.push(n);
      }
    }
    const leads = (id: string) => id === root || reaches(id, root);
    const floorSet = new Set(floors);
    // Still on the floor, or fastened through to a part that is. The chain may be a local pair
    // the spanning rails have not joined to the assembly root.
    const grounded = (id: string) => {
      const walk = new Set<string>();
      const s = [id];
      while (s.length) {
        const x = s.pop()!;
        if (walk.has(x)) continue;
        walk.add(x);
        if (out.get(x)?.how === "floor") return true;
        for (const n of out.get(x)?.on ?? []) s.push(n);
      }
      return false;
    };
    const tryAttach = (id: string, holder: string) => {
      const part = byId.get(id);
      // A thin face stays a floor start: the joint sentence would buy glue; the floor sentence does not.
      if (!part || screwShy(part) || holder === id || sitsOn(id, holder)) return false;
      // Steps place a repeated name at its first mention. A second part of that name cannot
      // wait on something the first mention is already past.
      if (panels.some((p) => p.id !== id && p.name === part.name)) return false;
      // A floor part fastens only to another floor part of its assembly. A board, rail or floor that
      // spans two floor parts waits for both; holding one of them on it would place the board first.
      if (!floorSet.has(holder)) return false;
      // The neighbor has to be one this part meets. Sharing a rail is not meeting: the rail stays
      // after both ends, and the two ends share a start only when they touch.
      const holderPanel = byId.get(holder);
      const declared = part.joints?.some((x) => x.with === holder) || holderPanel?.joints?.some((x) => x.with === id);
      if (!declared && !faceContact(boxes.get(id)!, boxes.get(holder)!)) return false;
      if (reaches(holder, id) || !grounded(holder)) return false;
      // A board that already meets several floor parts is a span. It can take a part only when it
      // leads back to the assembly root. A pair of legs that only meet each other can still share a start.
      if (!leads(holder)) {
        const also = (adj.get(holder) ?? []).filter((n) => {
          if (n === id || out.get(n)?.how !== "floor") return false;
          const other = byId.get(n);
          const joint = holderPanel?.joints?.some((x) => x.with === n) || other?.joints?.some((x) => x.with === holder);
          return joint || faceContact(boxes.get(holder)!, boxes.get(n)!);
        });
        if (also.length > 0) return false;
      }
      const info = out.get(id);
      if (!info) return false;
      const A = boxes.get(id)!, B = boxes.get(holder)!;
      const rests = Math.abs(B.max[1] - A.min[1]) <= 0.1 && overlap(A, B, 0) >= 0.25 && overlap(A, B, 2) >= 0.25;
      out.set(id, { ...info, how: rests ? "rests" : "side", on: [holder] });
      return true;
    };
    let left = floors.filter((id) => id !== root).sort((a, b) => (dist.get(a) ?? 99) - (dist.get(b) ?? 99) || (used.get(a) ?? 0) - (used.get(b) ?? 0) || rank(a, b));
    for (let pass = 0; pass < floors.length + 1 && left.length; pass++) {
      const next: string[] = [];
      for (const id of left) {
        const neighbors = adj.get(id) ?? [];
        const d = dist.get(id) ?? 99;
        const closer = neighbors.filter((n) => (dist.get(n) ?? 99) < d);
        const sortHolders = (pool: string[]) => [...pool].sort((a, b) =>
          (a === root ? -1 : b === root ? 1 : 0) ||
          (leads(a) ? 0 : 1) - (leads(b) ? 0 : 1) ||
          (reaches(a, id) ? 1 : 0) - (reaches(b, id) ? 1 : 0) ||
          rank(a, b));
        const ordered = [...new Set([...sortHolders(closer), ...sortHolders(neighbors)])];
        if (!ordered.some((n) => tryAttach(id, n))) next.push(id);
      }
      if (next.length === left.length) break;
      left = next;
    }
  }
}

/**
 * Supports run one way: two parts screwed side to side cannot each wait for the other. Parts are ranked
 * floor first, then lower, then larger; a support earlier in that rank always holds, and a later one holds
 * only where it closes no loop — so every build has an order in which each part follows its supports.
 */
function acyclic(out: Map<string, SupportInfo>, panels: Panel[], boxes: Map<string, Box>): Map<string, SupportInfo> {
  const vol = (b: Box) => (b.max[0] - b.min[0]) * (b.max[1] - b.min[1]) * (b.max[2] - b.min[2]);
  const rank = new Map(
    [...panels]
      .sort((a, b) => {
        const A = boxes.get(a.id)!, B = boxes.get(b.id)!;
        const fa = out.get(a.id)?.how === "floor" ? 0 : 1, fb = out.get(b.id)?.how === "floor" ? 0 : 1;
        return fa - fb || A.min[1] - B.min[1] || vol(B) - vol(A);
      })
      .map((p, i) => [p.id, i]),
  );
  const on = new Map<string, Set<string>>([...out].map(([k, i]) => [k, new Set(i.on.filter((s) => s !== k && rank.get(s)! < rank.get(k)!))]));
  const reaches = (from: string, to: string) => {
    const seen = new Set<string>();
    const stack = [from];
    while (stack.length) {
      const x = stack.pop()!;
      if (x === to) return true;
      if (seen.has(x)) continue;
      seen.add(x);
      stack.push(...(on.get(x) ?? []));
    }
    return false;
  };
  for (const [k, info] of out) {
    for (const s of info.on) {
      if (s === k || on.get(k)!.has(s) || reaches(s, k)) continue;
      on.get(k)!.add(s);
    }
  }
  const next = new Map<string, SupportInfo>();
  for (const [k, info] of out) next.set(k, { ...info, on: info.on.filter((s, i) => on.get(k)!.has(s) && info.on.indexOf(s) === i) });
  return next;
}

/** Stick builds: each role group rests on the floor or on the groups that share its members' lower ends. */
export function roleSupports(instances: YardInstance[]): Map<string, SupportInfo> {
  const roleOf = (i: YardInstance) => i.role || "member";
  const segs = instances.filter((i) => i.from && i.to);
  const out = new Map<string, SupportInfo>();
  const groups = new Map<string, YardInstance[]>();
  for (const i of segs) groups.set(roleOf(i), [...(groups.get(roleOf(i)) ?? []), i]);
  const touches = (pt: { x: number; y: number; z: number }, o: YardInstance) => {
    const a = o.from!, b = o.to!;
    const ab = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z };
    const L2 = ab.x * ab.x + ab.y * ab.y + ab.z * ab.z;
    const t = L2 < 1e-9 ? 0 : Math.max(0, Math.min(1, ((pt.x - a.x) * ab.x + (pt.y - a.y) * ab.y + (pt.z - a.z) * ab.z) / L2));
    return Math.hypot(a.x + ab.x * t - pt.x, a.y + ab.y * t - pt.y, a.z + ab.z * t - pt.z) <= 1;
  };
  for (const [role, members] of groups) {
    if (members.some((m) => Math.min(m.from!.y, m.to!.y) <= 0.1)) {
      out.set(role, { key: role, name: role, how: "floor", on: [] });
      continue;
    }
    const on = new Set<string>();
    for (const m of members) {
      const low = m.from!.y <= m.to!.y ? m.from! : m.to!;
      for (const o of segs) if (roleOf(o) !== role && touches(low, o)) on.add(roleOf(o));
    }
    out.set(role, { key: role, name: role, how: on.size ? "rests" : "side", on: [...on] });
  }
  return acyclicRoles(out, groups);
}

/** Build sequence when groups sit level: the frame first, then what ties it, then what it carries. */
const ROLE_RANK: [RegExp, number][] = [
  [/^(?:leg|post|pier|upright|wall|foot|feet|arch|frame|side|stand|spring|floor|base)s?$/, 0],
  [/^(?:rail|tie|brace|batten|stretcher|apron|ring|belt|support|crossbar|stop|axle|lattice|cleat|rung|joist|beam|bearer|spine)s?$/, 1],
  [/^(?:rafter|ridge|purlin)s?$/, 2],
  [/^(?:roof|shingle|slat|cup|arm|top|seat|deck|back|backrest|tread|shelf|lid|panel|plank)s?$/, 3],
];
function roleRank(role: string): number {
  const r = role.toLowerCase();
  return ROLE_RANK.find(([re]) => re.test(r))?.[1] ?? 1.5;
}

/**
 * Stick groups that touch each other can each "rest" on the other. A group rests only on a group that
 * sits lower (median of its members' low ends), or, level with it, on one earlier in the build sequence.
 * The support graph is then a tree to build up from, never a loop.
 */
function acyclicRoles(out: Map<string, SupportInfo>, groups: Map<string, YardInstance[]>): Map<string, SupportInfo> {
  const median = (xs: number[]) => {
    const s = [...xs].sort((a, b) => a - b);
    return s.length ? s[Math.floor((s.length - 1) / 2)] : 0;
  };
  const low = new Map<string, number>();
  for (const [role, members] of groups) low.set(role, median(members.map((m) => Math.min(m.from!.y, m.to!.y))));
  const below = (b: string, a: string) => {
    const d = (low.get(a) ?? 0) - (low.get(b) ?? 0);
    if (Math.abs(d) > 0.5) return d > 0;
    return roleRank(b) < roleRank(a);
  };
  for (const [role, info] of out) {
    if (info.how !== "rests") continue;
    const on = info.on.filter((b) => out.get(b)?.how === "floor" || below(b, role));
    out.set(role, on.length ? { ...info, on } : { ...info, how: "side", on: [] });
  }
  return out;
}

/** Supports for every part key the steps place (panel ids, or role names on stick builds). */
export function supportsOf(project: YardProject): Map<string, SupportInfo> {
  if (!project.panels.length) return roleSupports(project.instances);
  const out = panelSupports(project.panels, project.assumptions?.installMode === "wall");
  // A part set into another (a mirror in the door's rabbet) is mounted on that part, never the nearest one.
  for (const p of project.panels) {
    const host = p.joints?.find((j) => j.kind === "rabbet" || j.kind === "dado")?.with;
    if (host && host !== p.id && out.has(host)) out.set(p.id, { key: p.id, name: p.name, how: "side", on: [host] });
  }
  // A moving part rides on its pin or axle: the pin carries it, so the pin goes on first.
  const pins = project.panels.filter((p) => p.turns && /^dowel-/.test(p.materialId));
  const meets = (a: Panel, b: Panel) => {
    const [x, y] = [boxOf(a), boxOf(b)];
    return [0, 1, 2].every((i) => x.min[i] <= y.max[i] + 0.05 && y.min[i] <= x.max[i] + 0.05);
  };
  for (const p of project.panels) {
    if (!p.turns || pins.includes(p)) continue;
    const on = pins.filter((q) => meets(p, q)).map((q) => q.id);
    const info = out.get(p.id);
    if (!on.length || !info) continue;
    out.set(p.id, { ...info, how: "rests", on });
    for (const k of on) { const pin = out.get(k); if (pin) out.set(k, { ...pin, on: pin.on.filter((x) => x !== p.id) }); }
  }
  // A built-up rotor (hub, spokes, rims, paddles) goes together on its axle in order from the glued end,
  // each part on the parts it really touches; its collars on the axle at each end.
  for (const [id, link] of rotorChain(project.panels)) {
    const info = out.get(id);
    if (!info) continue;
    out.set(id, { ...info, how: link.how, on: link.on });
    const pin = out.get(link.pin);
    if (pin) out.set(link.pin, { ...pin, on: pin.on.filter((x) => x !== id) });
  }
  return out;
}
