/** Sink base for a bath, powder room, sink, or plumbing cue, or a bare vanity with a typed counter of 30–36. Bedroom, makeup, seating, stool, table, or mirror cues stay the knee-hole desk. The plumbing corridor stays clear. */
import { createId } from "@/lib/utils";
import { LEAF_GAP, doorFaceAsk, doorLeaves, doorRise } from "./hingedLeaf";
import { frontCue } from "./cueRules";
import { featureBay } from "./heldObjects";
import { askedDrawerCount, asksDoors, asksDrawers, centerDrawerBay, drawerBankSide, drawerRowsThatFit, drawerSection, mixedFrontZones, perBankDrawerEach, perBankDrawerPhrase, sideBankHeightNote, type BankSide } from "./frontSections";
import { P, PLY, isNoDoorsPrompt, panel, typedDoorCount, typedHeightInches } from "./fittedShared";
import { slidingDoorLayout } from "./slidingDoorCount";
import { detectMaterial } from "./promptHelpers";
import { classDefaultAssumedNotes, classDefaultDensifyTitle, guidanceConfirmTalk } from "./voiceHonesty";
import type { FittedSpec, Panel, YardProject } from "./types";

const PLUMB = /\b(?:bathrooms?|powder\s*rooms?|sinks?|baths?|plumbing)\b/;
const DESK = /\b(?:bedrooms?|makeup|make-up|dressing|seating)\b|\bsit(?:s|ting)?\b|\b(?:stools?|chairs?|tables?|mirrors?)\b|\bknee\s*space\b/;
const SPAN_OK = 14;
const BACK_T = 0.25;

/**
 * "double sink", "dual sink", "two sink", "double vanity", "his and hers vanity", "a sink on each side",
 * "sink vanity for two". A single sink is not one, and neither is a door or drawer counted by two.
 * A bathroom cabinet counts only with the sinks said outright ("bathroom cabinet with two sinks"); a kitchen or sink base is not a vanity.
 */
export function asksDoubleSink(lower: string): boolean {
  const vanity = /\bvanity\b/.test(lower);
  if ((!vanity && !(/\bcabinet\b/.test(lower) && /\b(?:bath(?:room)?s?|powder\s*rooms?)\b/.test(lower))) || /\bvanity\s+mirrors?\b/.test(lower) || /\bpocket\s+vanity\b/.test(lower)) return false;
  const t = lower.replace(/[-\u2010-\u2013]/g, " ");
  if (/\b(?:single|one)\s+(?:sinks?|basins?|bowls?)\b(?!\s+(?:on|at)\s+(?:each|either|both)\b)/.test(t)) return false;
  // A sink said to be absent is not a sink count, whatever else the prompt counts by two.
  if (/\b(?:no|without|w\/o|zero|0)\s+(?:(?:a|any|the)\s+)?(?:sinks?|basins?|bowls?)\b/.test(t)) return false;
  // Up to two describing words may sit between the count and the sink ("two vessel sinks"), never a door, drawer, or shelf.
  if (/\b(?:two|2|dual|double|twin)\s+(?:(?!(?:doors?|drawers?|shel(?:f|ves)|with|and|or|for|of|in|on|at)\b)[a-z]+\s+){0,2}(?:sinks?|basins?|bowls?|lavator(?:y|ies))\b/.test(t)) return true;
  if (/\b(?:sinks?|basins?|bowls?)\s+(?:on|at)\s+(?:each|either|both)\s+(?:sides?|ends?)\b/.test(t)) return true;
  if (!vanity) return false;
  if (/\bhis\s*(?:and|&|n|\/)\s*hers?\b/.test(t)) return true;
  if (/\b(?:double|dual|twin)\s+(?:(?:sink|basin|bowl|bath|bathroom|powder\s*room|lavatory)\s+)*vanit/.test(t)) return true;
  // "for two" / "two-person" is a sink count only beside a bath or sink cue, and only when "for two" ends the phrase or
  // is followed by a size, a joiner, or people. "for two toothbrushes" or "for two shoe pairs" counts something else.
  return PLUMB.test(t) && /\b(?:for\s+(?:two|2)\b(?=\s*(?:$|[,.;:)]|\d|(?:with|and|in|on|at|that|plus|using|people|persons?|adults?|kids?|children|users?|siblings?|sinks?|basins?)\b))|(?:two|2)\s+(?:person|people)\b)/.test(t);
}

export function isSinkVanityPrompt(lower: string, typedHeight?: number): boolean {
  if (asksDoubleSink(lower) && !DESK.test(lower)) return true;
  if (!/\bvanity\b/.test(lower) || /\bvanity\s+mirrors?\b/.test(lower) || /\bpocket\s+vanity\b/.test(lower)) return false;
  if (PLUMB.test(lower)) return true;
  if (DESK.test(lower)) return false;
  const h = typedHeightInches(lower) ?? typedHeight;
  return h != null && h >= 30 && h <= 36;
}

type Zone = { x: number; w: number; doors: number; drawers: number; pocket?: string; sink?: "left" | "right" };

/** A pair of doors under one sink, each leaf at least the width that is still a door and not a strip. */
const SINK_LEAF = 10.5;
const SINK_BANK_MIN = 11;
const SINK_BANK_AIM = 14;
const SINK_BANK_MAX = 16;
const sinkPair = () => 2 * SINK_LEAF + 2 * LEAF_GAP.reveal + LEAF_GAP.between;
const r8 = (n: number) => Math.round(n * 8) / 8;
const leafOf = (bay: number, n: number) => (bay - 2 * LEAF_GAP.reveal - Math.max(0, n - 1) * LEAF_GAP.between) / Math.max(1, n);

function tileZones(innerX: number, innerW: number, parts: { w: number; doors: number; drawers: number; sink?: "left" | "right" }[]): Zone[] | null {
  let x = innerX;
  const out: Zone[] = parts.map((part, i) => {
    const last = i === parts.length - 1;
    const w = last ? r8(innerX + innerW - x) : r8(part.w);
    const zone: Zone = { x, w, doors: part.doors, drawers: part.drawers, sink: part.sink };
    x = r8(x + w + (last ? 0 : P));
    return zone;
  });
  const bayOk = (z: Zone) => !z.sink || (z.doors >= 2 ? leafOf(z.w, z.doors) + 1e-6 >= SINK_LEAF : z.w + 1e-6 >= sinkPair());
  if (out.some((z) => !(z.w > 0) || !bayOk(z) || (z.drawers > 0 && z.w + 1e-6 < SINK_BANK_MIN))) return null;
  return out;
}

/**
 * Two sink bays, with a center drawer bank or a divider between them, or a drawer bank at each end
 * when the ask puts drawers on each side. Null when a sink leaf would come out under 10 1/2".
 */
function layoutDoubleSink(innerX: number, innerW: number, o: { doors: number; sideDrawers: number; end: "left" | "right" | null; endDrawers: number; centerDrawers: number; inventCenter: boolean }): Zone[] | null {
  const minBay = sinkPair();
  const bankW = (room: number) => r8(Math.min(SINK_BANK_MAX, room + 1e-6 >= SINK_BANK_AIM ? SINK_BANK_AIM : room));
  if (o.sideDrawers >= 2) {
    const gaps = 3 * P;
    const room = (innerW - gaps - 2 * minBay) / 2;
    if (room + 1e-6 < SINK_BANK_MIN) return null;
    const bank = bankW(room);
    const bay = r8((innerW - gaps - 2 * bank) / 2);
    const leftN = Math.ceil(o.sideDrawers / 2);
    return tileZones(innerX, innerW, [
      { w: bank, doors: 0, drawers: leftN },
      { w: bay, doors: o.doors, drawers: 0, sink: "left" },
      { w: bay, doors: o.doors, drawers: 0, sink: "right" },
      { w: bank, doors: 0, drawers: o.sideDrawers - leftN },
    ]);
  }
  if (o.end && o.endDrawers > 0) {
    const gaps = 2 * P;
    const room = innerW - gaps - 2 * minBay;
    if (room + 1e-6 < SINK_BANK_MIN) return null;
    const bank = bankW(room);
    const bay = r8((innerW - gaps - bank) / 2);
    const sinkL = { w: bay, doors: o.doors, drawers: 0, sink: "left" as const };
    const sinkR = { w: bay, doors: o.doors, drawers: 0, sink: "right" as const };
    const stack = { w: bank, doors: 0, drawers: o.endDrawers };
    return tileZones(innerX, innerW, o.end === "left" ? [stack, sinkL, sinkR] : [sinkL, sinkR, stack]);
  }
  if (o.centerDrawers > 0) {
    const gaps = 2 * P;
    const room = innerW - gaps - 2 * minBay;
    if (room + 1e-6 >= SINK_BANK_MIN) {
      const bank = bankW(room);
      const bay = r8((innerW - gaps - bank) / 2);
      const banked = tileZones(innerX, innerW, [
        { w: bay, doors: o.doors, drawers: 0, sink: "left" },
        { w: bank, doors: 0, drawers: o.centerDrawers },
        { w: bay, doors: o.doors, drawers: 0, sink: "right" },
      ]);
      if (banked) return banked;
    }
    if (!o.inventCenter) return null;
  }
  if (innerW - P + 1e-6 < 2 * minBay) return null;
  const bay = r8((innerW - P) / 2);
  return tileZones(innerX, innerW, [
    { w: bay, doors: o.doors, drawers: 0, sink: "left" },
    { w: bay, doors: o.doors, drawers: 0, sink: "right" },
  ]);
}

function zones(innerX: number, innerW: number, doorN: number, drawerN: number, pocket: { w: number; name: string } | null, side: BankSide | null, spanLimit: number): Zone[] {
  if (pocket && pocket.w + 10 < innerW) {
    return [{ x: innerX, w: pocket.w, doors: 0, drawers: 0, pocket: pocket.name }, ...zones(innerX + pocket.w + P, innerW - pocket.w - P, doorN, drawerN, null, side, spanLimit)];
  }
  // A named side, or a wide pair of doors with a stack of drawers, is banks plus the door bay that remains.
  // One door and one drawer with no side named keeps the single left bank it has always had.
  if (drawerN > 0 && doorN > 0 && (side || (doorN >= 2 && drawerN >= 2 && innerW >= 36))) {
    const banked = mixedFrontZones(innerX, innerW, doorN, drawerN, side ?? "both", spanLimit);
    if (banked.length > 1) return banked;
  }
  // "N drawers on each side" with no doors: a bank at each end and the sink bay open between them.
  if (drawerN >= 2 && doorN === 0 && side === "both") {
    const gaps = 2 * P;
    const bay = Math.min(innerW * 0.5, Math.max(14, innerW * 0.3));
    const bankW = Math.round(Math.min(16, (innerW - gaps - bay) / 2) * 8) / 8;
    if (bankW >= 11) {
      const leftN = Math.ceil(drawerN / 2);
      const midW = innerW - 2 * bankW - gaps;
      return [
        { x: innerX, w: bankW, doors: 0, drawers: leftN },
        { x: innerX + bankW + P, w: midW, doors: 0, drawers: 0 },
        { x: innerX + bankW + P + midW + P, w: bankW, doors: 0, drawers: drawerN - leftN },
      ];
    }
  }
  if (drawerN > 0) {
    const bank = Math.min(16, Math.max(doorN > 0 ? 11 : 12, innerW * (doorN > 0 ? 0.38 : 0.4)));
    return [
      { x: innerX, w: bank, doors: 0, drawers: drawerN },
      { x: innerX + bank + P, w: innerW - bank - P, doors: doorN, drawers: 0 },
    ];
  }
  return [{ x: innerX, w: innerW, doors: doorN, drawers: 0 }];
}
export function buildSinkVanity(spec: FittedSpec, prompt: string): YardProject | null {
  const lower = prompt.toLowerCase();
  const typedH = spec.typedAxes?.height ? spec.unit.height : undefined;
  if (spec.program !== "vanity" || spec.walls || !isSinkVanityPrompt(lower, typedH)) return null;
  const u = spec.unit;
  const { width: W, height: H, depth: D } = u;
  const x0 = -W / 2;
  let counterT = P;
  let bottomT = P;
  let kickH = H >= 16 ? 3.5 : 0;
  if (kickH + bottomT + counterT + 0.5 > H) {
    kickH = 0;
    counterT = Math.max(0.25, (H - 0.5) / 3);
    bottomT = counterT;
  }
  const counterY = H - counterT;
  const bottomY = kickH;
  const wantDrawers = asksDrawers(lower);
  const wantDoors = asksDoors(lower);
  // A vanity's drawer zones stack their drawers (no typed column layout), so a rows-by-columns grid is not its count.
  let drawerN = wantDrawers ? askedDrawerCount(lower, () => false) : 0;
  const askedEach = perBankDrawerEach(lower);
  let sideBankClamp: string | null = null;
  if (askedEach != null && drawerBankSide(lower) === "both") {
    const fit = drawerRowsThatFit(askedEach, counterY - (bottomY + bottomT), false);
    drawerN = fit * 2;
    if (fit < askedEach) sideBankClamp = sideBankHeightNote(perBankDrawerPhrase(lower) ?? `${askedEach} drawers on each side`, fit);
  }
  const doorFallback = typedDoorCount(prompt) ?? (W > 28 ? 2 : 1);
  const laidDoors = slidingDoorLayout(prompt, W, doorFallback);
  const doorN = isNoDoorsPrompt(lower) ? 0 : wantDoors ? laidDoors.count : wantDrawers ? 0 : W > 28 ? 2 : 1;
  const bay = featureBay(prompt);
  const innerX = x0 + P;
  const innerW = Math.max(P, W - 2 * P);
  const corridorX = innerX + (innerW - Math.min(SPAN_OK, innerW)) / 2;
  const pocketW = bay ? Math.min(Math.max(bay.object.width + 2, 8.5), Math.max(P * 2, corridorX - innerX - P)) : 0;
  const pocket = bay && pocketW + 10 < innerW ? { w: pocketW, name: bay.object.label } : null;
  const mat0 = detectMaterial(prompt);
  const sheetT = mat0.dims.thickness ?? mat0.dims.height ?? P;
  const thinSheet = sheetT <= 0.3;
  const maxClear = sheetT <= 0.3 ? SPAN_OK : sheetT >= 1.1 ? 72 : 36;
  const side = drawerBankSide(lower);
  const gap = counterY - (bottomY + bottomT);
  let doubleNarrow: string | null = null;
  let centerClamp: string | null = null;
  let front = zones(innerX, innerW, doorN, drawerN, pocket, side, Math.max(8, maxClear - P / 2));
  if (asksDoubleSink(lower) && !pocket && !doorFaceAsk(lower).sliding) {
    const clear = gap;
    let center = 0;
    let invent = false;
    if (side !== "both" && side !== "left" && side !== "right") {
      if (wantDrawers) center = drawerRowsThatFit(drawerN, clear, false);
      else {
        const fit = drawerRowsThatFit(3, clear, false);
        // A typed "no drawers" gets no invented bank: cue rules would strip it and every note that names a drawer.
        if (!wantDoors && !frontCue(lower, "drawers").none && clear / fit - 0.125 >= 3 - 1e-6) { center = fit; invent = true; }
      }
    }
    const laid = layoutDoubleSink(innerX, innerW, {
      doors: isNoDoorsPrompt(lower) ? 0 : 2,
      sideDrawers: side === "both" ? drawerN : 0,
      end: side === "left" || side === "right" ? side : null,
      endDrawers: side === "left" || side === "right" ? drawerN : 0,
      centerDrawers: center,
      inventCenter: invent,
    });
    if (laid) {
      front = laid;
      if (wantDrawers && side !== "both" && side !== "left" && side !== "right" && center < drawerN) {
        const word = (n: number) => `${n} drawer${n === 1 ? "" : "s"}`;
        centerClamp = `You asked for ${word(drawerN)}. This height fits ${word(center)}, so ${word(center)} ${center === 1 ? "is" : "are"} built.`;
      }
    } else doubleNarrow = side === "both" && wantDrawers
      ? `You asked for two sinks. With the drawer banks, this ${W}" width fits one sink, so this vanity has one sink bay.`
      : `You asked for two sinks. This ${W}" width fits one sink, so this vanity has one sink bay.`;
  }
  const talkDoors = front.reduce((n, z) => n + z.doors, 0);
  const talkDrawers = front.reduce((n, z) => n + z.drawers, 0);
  const sinkBays = front.filter((z) => z.sink);
  const twoSinks = sinkBays.length >= 2;
  // One sink sits over the middle bay, where its drain and supply lines come up: a drawer bank cannot share it.
  const sinkMiddle = !twoSinks && talkDrawers > 0 && centerDrawerBay(lower)
    ? 'You asked for drawers in the middle. The sink sits over the middle bay, where its drain and supply lines come up, so the drawers stand beside the sink doors.' + (asksDoubleSink(lower) ? "" : ' Type "double sink" to put the drawers between two sinks.')
    : null;
  const falseH = (twoSinks ? talkDoors > 0 : talkDrawers === 0 && talkDoors > 0) && gap > 12 ? 5 : 0;
  const panels: Panel[] = [];
  panels.push(panel("upright", "Left upright", x0, 0, 0, P, H, D));
  panels.push(panel("upright", "Right upright", x0 + W - P, 0, 0, P, H, D));
  const boxD = Math.max(P * 2, D - BACK_T);
  panels.push(panel("top", "Counter", innerX, counterY, thinSheet ? 0 : BACK_T, innerW, counterT, boxD + (thinSheet ? BACK_T : 0)));
  const uprightLen = Math.max(H, D);
  const faceStrips = (type: Panel["type"], name: string, x: number, y: number, z: number, w: number, h: number, d: number) => {
    const n = Math.max(1, Math.ceil(w / Math.max(4, uprightLen - 0.2)));
    const each = w / n;
    for (let i = 0; i < n; i++) panels.push(panel(type, n === 1 ? name : `${name} ${i + 1}`, x + i * each, y, z, each, h, d));
  };
  if (kickH > 0) faceStrips("kick", "Toekick", innerX, 0, D - 3 - P, innerW, kickH, P);
  const railH = Math.min(5, Math.max(2.5, counterY - bottomY - bottomT - 8));
  const railY = counterY - railH - (thinSheet ? 0 : 0.2);
  if (railH >= 2 && innerW > 4 && railY > bottomY + bottomT) panels.push(panel("back", "Back", innerX, railY, 0, innerW, railH, BACK_T));

  const doors = front.filter((z) => z.doors > 0);
  const sink = doors.length ? doors : front.filter((z) => !z.pocket && z.drawers === 0);
  const zoneX = sink.length ? Math.min(...sink.map((z) => z.x)) : innerX;
  const zoneW = sink.length ? Math.max(...sink.map((z) => z.x + z.w)) - zoneX : innerW;
  const bayW = Math.min(zoneW, sheetT <= 0.3 ? SPAN_OK : Math.max(SPAN_OK, maxClear - 1));
  const bayX = zoneX + (zoneW - bayW) / 2;
  const plumb = twoSinks
    ? sinkBays.map((z) => {
        const w = Math.min(z.w, sheetT <= 0.3 ? SPAN_OK : Math.max(SPAN_OK, maxClear - 1));
        return { x: z.x + (z.w - w) / 2, w };
      })
    : [{ x: bayX, w: bayW }];
  const hitsBay = (x: number, w = P) => plumb.some((b) => x < b.x + b.w - 0.02 && x + w > b.x + 0.02);
  const xs: number[] = [];
  const addX = (x: number) => {
    if (x < innerX + 0.4 || x + P > innerX + innerW - 0.4 || hitsBay(x) || xs.some((q) => Math.abs(q - x) < P)) return;
    xs.push(x);
  };
  front.forEach((zone, i) => { if (i < front.length - 1) addX(zone.x + zone.w); });
  const stops = () => [innerX, ...xs.map((x) => x + P / 2), innerX + innerW].sort((a, b) => a - b);
  if (stops().reduce((m, x, i, a) => (i ? Math.max(m, x - a[i - 1]) : 0), 0) > maxClear) {
    for (const b of plumb) { addX(b.x - P); addX(b.x + b.w); }
  }
  // A thin face is planed in place, so the stile stands on the floor in front of the bottom instead of notching it.
  const thin = sheetT <= 0.3 && xs.length > 0;
  const toeZ = D - 3 - P;
  const stileD = thin ? Math.max(boxD * 0.54, 11) : Math.min(boxD * 0.62, Math.max(4, toeZ - BACK_T - 0.5));
  const stileZ = thin ? Math.max(BACK_T + 0.3, toeZ - 0.7 - stileD) : BACK_T + 0.2;
  const bottomD = thin ? Math.max(4, stileZ - BACK_T - 0.25) : boxD;
  panels.push(panel("bottom", "Bottom (open back)", innerX, bottomY, BACK_T, innerW, bottomT, bottomD));
  const stileY = thin ? 0 : bottomY + bottomT;
  for (const x of xs) {
    const side = front.find((z) => z.pocket && Math.abs(z.x + z.w - x) < 0.2);
    const h = counterY - stileY;
    if (h > 2 && stileD > 2 && !hitsBay(x)) panels.push(panel("rail", side?.pocket ? `${side.pocket} pocket wall` : "Bay stile", x, stileY, stileZ, P, h, stileD));
    if (kickH >= 2 && !hitsBay(x)) panels.push(panel("rail", "Kick support", x, 0, BACK_T + 0.2, P, kickH, Math.min(bottomD * 0.8, bottomD - 0.3)));
  }
  front.forEach((zone) => {
    if (zone.drawers > 0 && zone.w > 2 && counterY - (bottomY + bottomT) > 2) {
      const clear = counterY - (bottomY + bottomT);
      const shares = clear / zone.drawers > 12;
      panels.push(...drawerSection({
        x0: zone.x, innerW: zone.w, yBottom: bottomY + bottomT, yTop: counterY, depth: D,
        count: zone.drawers, width: zone.w, shares, rowIn: shares ? 8 : undefined,
      }).panels);
    }
    if (zone.doors > 0 && zone.w > 2 && gap - falseH > 0.5) {
      const rise = doorRise(bottomY + bottomT, counterY - falseH - (bottomY + bottomT));
      if (rise.h > 0.25 && zone.w > 1) {
        const leaves = doorLeaves({ x: zone.x, w: zone.w, count: zone.doors });
        if (zone.sink) {
          const tag = zone.sink === "left" ? "Left sink" : "Right sink";
          leaves.forEach((leaf, i) => { leaf.name = leaves.length === 1 ? `${tag} door` : `${tag} ${i === 0 ? "left" : "right"} door`; });
        }
        const lap = LEAF_GAP.reveal + 0.25;
        if (zone.x <= innerX + 0.2) { leaves[0].x -= lap; leaves[0].w += lap; }
        if (zone.x + zone.w >= innerX + innerW - 0.2) leaves[leaves.length - 1].w += lap;
        for (const leaf of leaves) panels.push(panel("door", leaf.name, leaf.x, rise.y, D, Math.max(0.5, leaf.w), rise.h + (falseH > 0 ? 0 : lap), P));
      }
    }
  });
  if (falseH > 0 && twoSinks) {
    for (const zone of sinkBays) {
      const outerL = zone.x <= innerX + 0.2;
      const outerR = zone.x + zone.w >= innerX + innerW - 0.2;
      panels.push(panel("rail", zone.sink === "left" ? "Left false front" : "Right false front", zone.x - (outerL ? 0.25 : 0), counterY - falseH, D, zone.w + (outerL ? 0.25 : 0) + (outerR ? 0.25 : 0), falseH, P));
    }
  } else if (falseH > 0) faceStrips("rail", "False front", innerX - 0.25, counterY - falseH, D, innerW + 0.5, falseH, P);

  const wantMirror = /\bmirrors?\b/.test(lower) && !/\bno\s+mirror\b/.test(lower);
  if (wantMirror) {
    const mirrorW = Math.max(8, W - 4);
    const mirror = panel("mirror", "Mirror", -mirrorW / 2, H, 0, mirrorW, Math.min(30, Math.max(12, W * 0.6)), 0.25, "hardware");
    mirror.id = createId("mirror");
    panels.push(mirror);
  }

  const name = classDefaultDensifyTitle("Vanity", prompt, { width: W, height: H, depth: D });
  const nWord = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const frontTalk = talkDoors && talkDrawers ? `${nWord(talkDoors, "door")} and ${nWord(talkDrawers, "drawer")}` : talkDoors ? nWord(talkDoors, "door") : talkDrawers ? nWord(talkDrawers, "drawer") : "an open front";
  const where = side === "both" ? "on the sides" : side === "left" ? "on the left" : side === "right" ? "on the right" : "between them";
  const doubleTalk = talkDoors ? `${nWord(talkDoors, "door")} in two sink bays` : "two sink bays";
  const sinkTalk = twoSinks
    ? `Sink base with ${doubleTalk}${talkDrawers ? ` and ${nWord(talkDrawers, "drawer")} ${where}` : ""}${kickH > 0 ? " and a toe kick" : ""}. The back is open below a top nailer so the drain and the supply lines come through. No shelf or drawer runs through either sink opening.${falseH > 0 ? " A false front sits under each sink, where a drawer would hit the bowl." : ""}`
    : `Sink base with ${frontTalk}${kickH > 0 ? " and a toe kick" : ""}. The back is open below a top nailer so the drain and the supply lines come through. No shelf runs through that opening.${falseH > 0 ? " A false front sits under the top, where a drawer would hit the bowl." : ""}`;
  const notes = [
    `${name}. Stands on its own on the floor.`,
    `Unit ${W}" W × ${D}" D × ${H}" H. ¾" plywood.`,
    sinkTalk,
    ...(doubleNarrow ? [doubleNarrow] : []),
    ...(centerClamp ? [centerClamp] : []),
    ...(sinkMiddle ? [sinkMiddle] : []),
    ...(sideBankClamp ? [sideBankClamp] : []),
    ...(wantMirror ? ["The mirror is a bought piece. It is not cut from plywood."] : []),
    ...(laidDoors.note ? [laidDoors.note] : []),
    guidanceConfirmTalk(`${prompt} ${name}`, "floor"),
    ...classDefaultAssumedNotes(prompt, "Vanity", { width: W, height: H, depth: D }),
  ];
  return {
    id: createId("proj"),
    name,
    prompt,
    kind: "closet",
    overall: { width: W, height: H, depth: D },
    instances: [],
    panels,
    primaryMaterialId: PLY,
    notes,
    historic: false,
    opening: spec.opening,
    fitted: {
      ...spec,
      name,
      unit: { ...u, width: W, depth: D, height: H, counterH: H, kneeW: undefined, shelfCount: 0, doors: talkDoors > 0, drawersPerBank: talkDrawers || undefined, mirror: wantMirror, rod: false },
    },
    assumptions: { load: "medium", units: "inches", installMode: "freestanding", wallType: "wood_stud" },
  };
}
