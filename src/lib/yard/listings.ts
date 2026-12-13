/**
 * Buyable listings for catalog stock.
 * Same measurements only. Sorted cheapest first for the amount needed, any store (sortOffersByPrice).
 * Prices are last checked on the product page — not a live API.
 * Every offer href goes through outboundHref (outbound.ts) — inert until an affiliate ID is set.
 */

import type { BomLine, BuildPlan, ShopOffer } from "./types";
import { FORGE_CATALOG, getCatalogItem, hardwareSale } from "./catalog";
import { toPrimitive } from "./geometry";
import {
  affiliateUrl,
  shopLinks,
  amazonSearchUrl,
  homeDepotSearchUrl,
  lowesSearchUrl,
  walmartSearchUrl,
  type ShopRetailer,
} from "./shop";
import { hardwareCatalogIdFromHay } from "./voiceHonesty";
import { affiliateDisclosure, outboundHref, storeOf, type Store } from "./outbound";
import { speciesBoardUsd, speciesOfBoardLabel } from "./speciesPrice";
import { CEDAR, EXTERIOR_PLY } from "./checkedStock";
import { NAMED_LUMBER_SPECIES, speciesOfSheetPhrase, type NamedLumberSpecies } from "./namedLumberSpecies";
import { cutLabelMatchesRole, pricedStockNoun, roleMatches, speciesPlywoodLiningAsk, stockPhrases } from "./partBoundStock";
import { cutListName } from "./shopPlural";

export type ListingOffer = {
  catalogId: string;
  retailer: "amazon" | "homedepot" | "lowes" | "walmart";
  title: string;
  href: string;
  asin?: string;
  packQty: number;
  packPrice: number;
  lengthIn: number;
  widthIn?: number;
  thickIn?: number;
  checkedAt: string;
};

export type PricedOffer = ListingOffer & {
  unitPrice: number;
  packsNeeded: number;
  lineTotal: number;
  best: boolean;
};

const CHECK = "2026-08-19";

export const LISTINGS: ListingOffer[] = [
  {
    catalogId: "popsicle-standard",
    retailer: "amazon",
    title: "GUSTO 4.5\" popsicle sticks, 1000 count",
    href: "https://www.amazon.com/dp/B0931TYTN4",
    asin: "B0931TYTN4",
    packQty: 1000,
    packPrice: 14.98,
    lengthIn: 4.5,
    widthIn: 0.375,
    thickIn: 0.08,
    checkedAt: CHECK,
  },
  {
    catalogId: "popsicle-standard",
    retailer: "amazon",
    title: "CraftySticks 4.5\" x 3/8\" sticks, 1000 pack",
    href: "https://www.amazon.com/dp/B07YM541VG",
    asin: "B07YM541VG",
    packQty: 1000,
    packPrice: 28.95,
    lengthIn: 4.5,
    widthIn: 0.375,
    thickIn: 0.09,
    checkedAt: CHECK,
  },
  {
    catalogId: "popsicle-jumbo",
    retailer: "amazon",
    title: "Darice 6\" jumbo craft sticks, 500 pack",
    href: "https://www.amazon.com/dp/B0CPKHS44K",
    asin: "B0CPKHS44K",
    packQty: 500,
    packPrice: 12.99,
    lengthIn: 6,
    widthIn: 0.75,
    thickIn: 0.08,
    checkedAt: CHECK,
  },
  {
    catalogId: "popsicle-jumbo",
    retailer: "amazon",
    title: "1200 pack 6\" jumbo wood sticks",
    href: "https://www.amazon.com/dp/B0CD7PP3R1",
    asin: "B0CD7PP3R1",
    packQty: 1200,
    packPrice: 18.99,
    lengthIn: 6,
    widthIn: 0.75,
    thickIn: 0.08,
    checkedAt: CHECK,
  },
  {
    catalogId: "toothpick",
    retailer: "walmart",
    title: "Diamond Classic round toothpicks, 800 count",
    href: "https://www.walmart.com/ip/Diamond-Classic-Round-Toothpicks-Toothpick-Box-800-Count-Wood-Toothpicks/15055437",
    packQty: 800,
    packPrice: 2.97,
    lengthIn: 2.5,
    checkedAt: CHECK,
  },
  {
    catalogId: "toothpick",
    retailer: "amazon",
    title: "Royal plain round toothpicks, 800 count",
    href: "https://www.amazon.com/dp/B01E5UD40I",
    asin: "B01E5UD40I",
    packQty: 800,
    packPrice: 6.49,
    lengthIn: 2.5,
    checkedAt: CHECK,
  },
  {
    catalogId: "straw-plastic",
    retailer: "amazon",
    title: "Plastic drinking straws, 500 count (7.75\")",
    href: "https://www.amazon.com/s?k=plastic+drinking+straws+bulk+500",
    packQty: 500,
    packPrice: 8.99,
    lengthIn: 7.75,
    checkedAt: CHECK,
  },
  {
    catalogId: "straw-plastic",
    retailer: "walmart",
    title: "Great Value plastic straws, 250 count",
    href: "https://www.walmart.com/search?q=plastic+drinking+straws+bulk",
    packQty: 250,
    packPrice: 4.48,
    lengthIn: 7.75,
    checkedAt: CHECK,
  },
  {
    catalogId: "straw-plastic",
    retailer: "amazon",
    title: "Clear plastic straws bulk pack, 1000 count",
    href: "https://www.amazon.com/s?k=plastic+straws+1000+count",
    packQty: 1000,
    packPrice: 12.99,
    lengthIn: 7.75,
    checkedAt: CHECK,
  },
  {
    catalogId: "bamboo-skewer-12",
    retailer: "amazon",
    title: "Perfect Stix 12\" bamboo skewers, 100 count",
    href: "https://www.amazon.com/s?k=Perfect+Stix+12+inch+bamboo+skewers+100",
    packQty: 100,
    packPrice: 6.99,
    lengthIn: 12,
    checkedAt: CHECK,
  },
  {
    catalogId: "lumber-2x4-8",
    retailer: "homedepot",
    title: "2x4x96\" #2 KD-HT stud",
    href: "https://www.homedepot.com/p/2-in-x-4-in-x-96-in-2-Premium-Grade-KD-HT-Stud-058449/312528776",
    packQty: 1,
    packPrice: 3.95,
    lengthIn: 96,
    widthIn: 3.5,
    thickIn: 1.5,
    checkedAt: CHECK,
  },
  {
    catalogId: "lumber-2x4-8",
    retailer: "lowes",
    title: "2x4x8 kiln-dried whitewood stud",
    href: "https://www.lowes.com/search?searchTerm=2x4x8%20stud",
    packQty: 1,
    packPrice: 4.15,
    lengthIn: 96,
    widthIn: 3.5,
    thickIn: 1.5,
    checkedAt: CHECK,
  },
  {
    catalogId: "lumber-1x2-8",
    retailer: "homedepot",
    title: "1x2x8 pine board (3/4\" × 1-1/2\" actual)",
    href: "https://www.homedepot.com/s/1x2x8%20pine",
    packQty: 1,
    packPrice: 2.48,
    lengthIn: 96,
    widthIn: 1.5,
    thickIn: 0.75,
    checkedAt: CHECK,
  },
  {
    catalogId: "lumber-1x3-8",
    retailer: "homedepot",
    title: "1x3x8 pine board (3/4\" × 2-1/2\" actual)",
    href: "https://www.homedepot.com/s/1x3x8%20pine",
    packQty: 1,
    packPrice: 3.28,
    lengthIn: 96,
    widthIn: 2.5,
    thickIn: 0.75,
    checkedAt: CHECK,
  },
  {
    catalogId: "lumber-2x2-8",
    retailer: "homedepot",
    title: "2x2x8 lumber (1-1/2\" actual)",
    href: "https://www.homedepot.com/s/2x2x8%20lumber",
    packQty: 1,
    packPrice: 4.5,
    lengthIn: 96,
    widthIn: 1.5,
    thickIn: 1.5,
    checkedAt: CHECK,
  },
  {
    catalogId: "lumber-4x4-8",
    retailer: "homedepot",
    title: "4x4x8 fir post (3-1/2\" actual)",
    href: "https://www.homedepot.com/s/4x4x8%20post",
    packQty: 1,
    packPrice: 14.5,
    lengthIn: 96,
    widthIn: 3.5,
    thickIn: 3.5,
    checkedAt: CHECK,
  },
  {
    catalogId: "closet-rod",
    retailer: "homedepot",
    title: '1-1/4" closet rod, 8 ft',
    href: "https://www.homedepot.com/s/1-1%2F4%20inch%20closet%20rod",
    packQty: 1,
    packPrice: 14,
    lengthIn: 96,
    checkedAt: CHECK,
  },
  {
    catalogId: "plywood-3-4-4x8",
    retailer: "homedepot",
    title: "3/4\" x 4x8 Sande plywood",
    href: "https://www.homedepot.com/p/SANDEPLY-18mm-Sande-Plywood-3-4-in-Category-x-4-ft-x-8-ft-Actual-0-709-in-x-48-in-x-96-in-454559/203414066",
    packQty: 1,
    packPrice: 38.43,
    lengthIn: 96,
    widthIn: 48,
    thickIn: 0.709,
    checkedAt: CHECK,
  },
  {
    catalogId: "pvc-3-4-sch40",
    retailer: "homedepot",
    title: "Charlotte 3/4\" x 10' Sch 40 PVC",
    href: "https://www.homedepot.com/p/Charlotte-Pipe-3-4-in-x-10-ft-PVC-Schedule-40-Pressure-Plain-End-Pipe-PVC-04007-0600/100348472",
    packQty: 1,
    packPrice: 5.76,
    lengthIn: 120,
    checkedAt: CHECK,
  },
  {
    catalogId: "pvc-3-4-sch40",
    retailer: "lowes",
    title: "3/4\" x 10' Sch 40 PVC pipe",
    href: "https://www.lowes.com/search?searchTerm=3%2F4%20inch%20schedule%2040%20PVC%2010%20ft",
    packQty: 1,
    packPrice: 6.28,
    lengthIn: 120,
    checkedAt: CHECK,
  },
  {
    catalogId: "dowel-1-2-36",
    retailer: "amazon",
    title: "1/2\" x 36\" hardwood dowels, 10 pack",
    href: "https://www.amazon.com/s?k=ALBO+1%2F2+x+36+wooden+dowel+10+pack",
    packQty: 10,
    packPrice: 16.99,
    lengthIn: 36,
    checkedAt: CHECK,
  },
  {
    catalogId: "glue",
    retailer: "homedepot",
    title: "Titebond Original wood glue, 8 oz",
    href: "https://www.homedepot.com/p/Titebond-8-oz-Original-Wood-Glue-5063/202180088",
    packQty: 1,
    packPrice: 4.98,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "glue",
    retailer: "amazon",
    title: "Titebond Original wood glue, 8 oz",
    href: "https://www.amazon.com/dp/B0002YWZPW",
    asin: "B0002YWZPW",
    packQty: 1,
    packPrice: 5.47,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "rubber-bands",
    retailer: "amazon",
    title: "Rubber bands, assorted sizes",
    href: "https://www.amazon.com/dp/B074B1KCXD",
    asin: "B074B1KCXD",
    packQty: 1,
    packPrice: 5.99,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "paper-fasteners",
    retailer: "amazon",
    title: "Brass paper fasteners (brads), 1/2\", 100 pack",
    href: "https://www.amazon.com/s?k=brass+paper+fasteners+brads",
    packQty: 1,
    packPrice: 6.49,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "chipboard-sheet",
    retailer: "amazon",
    title: "Chipboard sheets 8.5\" x 11\", 25 pack",
    href: "https://www.amazon.com/s?k=chipboard+sheets+8.5+x+11",
    packQty: 25,
    packPrice: 8.99,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "sisal-rope",
    retailer: "amazon",
    title: "3/8\" natural sisal rope, 100 ft",
    href: "https://www.amazon.com/s?k=3%2F8+inch+sisal+rope+100+ft",
    packQty: 1,
    packPrice: 19.99,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "frame-glass",
    retailer: "amazon",
    title: "Picture frame replacement glass",
    href: "https://www.amazon.com/s?k=picture+frame+replacement+glass",
    packQty: 1,
    packPrice: 6.99,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "acrylic-sheet",
    retailer: "amazon",
    title: "Clear acrylic sheet 9\" x 12\", 0.08\"",
    href: "https://www.amazon.com/s?k=clear+acrylic+sheet+9+x+12",
    packQty: 1,
    packPrice: 9.99,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "sawtooth-hanger",
    retailer: "amazon",
    title: "Sawtooth picture hangers with nails",
    href: "https://www.amazon.com/s?k=sawtooth+picture+hangers",
    packQty: 1,
    packPrice: 5.99,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "tape-packing",
    retailer: "homedepot",
    title: "Scotch 1.88\" packing tape",
    href: "https://www.homedepot.com/s/packing%20tape",
    packQty: 1,
    packPrice: 3.97,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "pvc-cement",
    retailer: "homedepot",
    title: "Oatey PVC regular cement, 8 oz",
    href: "https://www.homedepot.com/s/PVC%20cement",
    packQty: 1,
    packPrice: 7.48,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "pvc-tee",
    retailer: "homedepot",
    title: "Charlotte 3/4\" Sch 40 PVC tee",
    href: "https://www.homedepot.com/s/3%2F4%20inch%20PVC%20tee%20schedule%2040",
    packQty: 1,
    packPrice: 1.18,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "pvc-elbow-90",
    retailer: "homedepot",
    title: "Charlotte 3/4\" Sch 40 90 degree elbow",
    href: "https://www.homedepot.com/s/3%2F4%20inch%20PVC%2090%20elbow",
    packQty: 1,
    packPrice: 0.88,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "pvc-elbow-45",
    retailer: "homedepot",
    title: "Charlotte 3/4\" Sch 40 45 degree elbow",
    href: "https://www.homedepot.com/s/3%2F4%20inch%20PVC%2045%20elbow",
    packQty: 1,
    packPrice: 0.92,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "pvc-side-outlet",
    retailer: "homedepot",
    title: "FORMUFIT 3/4\" furniture-grade PVC 3-way elbow, 8 pack",
    href: "https://www.homedepot.com/p/Formufit-3-4-in-Furniture-Grade-PVC-3-Way-Elbow-in-White-8-Pack-F0343WE-WH-8/205749438",
    packQty: 8,
    packPrice: 18.99,
    lengthIn: 0,
    checkedAt: "2026-11-09",
  },
  {
    catalogId: "pvc-coupling",
    retailer: "homedepot",
    title: "Charlotte 3/4\" Sch 40 coupling",
    href: "https://www.homedepot.com/s/3%2F4%20inch%20PVC%20coupling",
    packQty: 1,
    packPrice: 0.68,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "pvc-cross",
    retailer: "homedepot",
    title: "Charlotte 3/4\" Sch 40 PVC cross",
    href: "https://www.homedepot.com/p/Charlotte-Pipe-3-4-in-PVC-Schedule-40-S-x-S-x-S-x-S-Cross-PVC024100600HD/203812455",
    packQty: 1,
    packPrice: 5.73,
    lengthIn: 0,
    checkedAt: "2026-11-09",
  },
  {
    catalogId: "pvc-cross",
    retailer: "homedepot",
    title: "FORMUFIT 3/4\" furniture-grade PVC cross, 8 pack",
    href: "https://www.homedepot.com/p/Formufit-3-4-in-Furniture-Grade-PVC-Cross-in-White-8-Pack-F034CRX-WH-8/205749468",
    packQty: 8,
    packPrice: 22.99,
    lengthIn: 0,
    checkedAt: "2026-11-09",
  },
  {
    catalogId: "pvc-4-way-tee",
    retailer: "homedepot",
    title: "FORMUFIT 3/4\" furniture-grade PVC 4-way tee, 8 pack",
    href: "https://www.homedepot.com/p/Formufit-3-4-in-Furniture-Grade-PVC-4-Way-Tee-in-White-8-Pack-F0344WT-WH-8/205749450",
    packQty: 8,
    packPrice: 20.99,
    lengthIn: 0,
    checkedAt: "2026-11-09",
  },
  {
    catalogId: "pvc-5-way-cross",
    retailer: "homedepot",
    title: "FORMUFIT 3/4\" furniture-grade PVC 5-way cross, 8 pack",
    href: "https://www.homedepot.com/p/Formufit-3-4-in-Furniture-Grade-PVC-5-Way-Cross-in-White-8-Pack-F0345WC-WH-8/205749456",
    packQty: 8,
    packPrice: 17.99,
    lengthIn: 0,
    checkedAt: "2026-11-09",
  },
  {
    catalogId: "pvc-cap",
    retailer: "homedepot",
    title: "Charlotte 3/4\" Sch 40 PVC cap",
    href: "https://www.homedepot.com/p/Charlotte-Pipe-3-4-in-PVC-Socket-Schedule-40-Pressure-Cap-PVC021160800HD/203811671",
    packQty: 1,
    packPrice: 0.91,
    lengthIn: 0,
    checkedAt: "2026-11-09",
  },
  {
    catalogId: "screws-8",
    retailer: "homedepot",
    title: "#8 x 1-1/4\" wood screws, 1 lb",
    href: "https://www.homedepot.com/s/%238%201-1%2F4%20wood%20screws",
    packQty: 1,
    packPrice: 8.47,
    lengthIn: 1.25,
    checkedAt: CHECK,
  },
  {
    catalogId: "screws-8",
    retailer: "amazon",
    title: "#8 x 1-1/4\" wood screws, 50 count",
    href: "https://www.amazon.com/dp/B09NNZB6M9",
    asin: "B09NNZB6M9",
    packQty: 1,
    packPrice: 9.29,
    lengthIn: 1.25,
    checkedAt: CHECK,
  },
  {
    catalogId: "screws-8",
    retailer: "homedepot",
    title: "#8 x 2-1/2\" wood screws, 1 lb",
    href: "https://www.homedepot.com/s/%238%202-1%2F2%20wood%20screws",
    packQty: 1,
    packPrice: 9.47,
    lengthIn: 2.5,
    checkedAt: CHECK,
  },
  {
    catalogId: "screws-8",
    retailer: "amazon",
    title: "#8 x 2-1/2\" wood screws, 50 count",
    href: "https://www.amazon.com/s?k=%238+2-1%2F2+wood+screws+50",
    packQty: 1,
    packPrice: 10.49,
    lengthIn: 2.5,
    checkedAt: CHECK,
  },
  {
    catalogId: "screws-8",
    retailer: "homedepot",
    title: "#8 x 1\" wood screws, 1 lb",
    href: "https://www.homedepot.com/s/%238%201%20inch%20wood%20screws",
    packQty: 1,
    packPrice: 7.97,
    lengthIn: 1,
    checkedAt: CHECK,
  },
  {
    catalogId: "screws-8",
    retailer: "amazon",
    title: "#8 x 1\" wood screws, 50 count",
    href: "https://www.amazon.com/s?k=%238+1+inch+wood+screws+50",
    packQty: 1,
    packPrice: 8.79,
    lengthIn: 1,
    checkedAt: CHECK,
  },
  {
    catalogId: "edge-banding",
    retailer: "amazon",
    title: "Iron-on birch edge banding, 3/4\" × 25 ft roll",
    href: "https://www.amazon.com/s?k=iron+on+edge+banding+birch+3%2F4",
    packQty: 1,
    packPrice: 8.98,
    lengthIn: 300,
    widthIn: 0.8125,
    thickIn: 0.02,
    checkedAt: CHECK,
  },
  {
    catalogId: "edge-banding",
    retailer: "homedepot",
    title: "Iron-on birch edge banding roll",
    href: "https://www.homedepot.com/s/iron%20on%20edge%20banding%20birch",
    packQty: 1,
    packPrice: 9.98,
    lengthIn: 300,
    widthIn: 0.8125,
    thickIn: 0.02,
    checkedAt: CHECK,
  },
  {
    catalogId: "drawer-slides-10",
    retailer: "amazon",
    title: "10\" side-mount drawer slides, pair",
    href: "https://www.amazon.com/s?k=10+inch+side+mount+drawer+slides",
    packQty: 1,
    packPrice: 12.99,
    lengthIn: 10,
    checkedAt: CHECK,
  },
  {
    catalogId: "drawer-slides-10",
    retailer: "homedepot",
    title: "10\" side-mount drawer slides",
    href: "https://www.homedepot.com/s/10%20inch%20side%20mount%20drawer%20slides",
    packQty: 1,
    packPrice: 14.98,
    lengthIn: 10,
    checkedAt: CHECK,
  },
  {
    catalogId: "drawer-slides-12",
    retailer: "amazon",
    title: "12\" side-mount drawer slides, pair",
    href: "https://www.amazon.com/s?k=12+inch+side+mount+drawer+slides",
    packQty: 1,
    packPrice: 12.99,
    lengthIn: 12,
    checkedAt: CHECK,
  },
  {
    catalogId: "drawer-slides-12",
    retailer: "homedepot",
    title: "12\" side-mount drawer slides",
    href: "https://www.homedepot.com/s/12%20inch%20side%20mount%20drawer%20slides",
    packQty: 1,
    packPrice: 14.98,
    lengthIn: 12,
    checkedAt: CHECK,
  },
  {
    catalogId: "drawer-slides-14",
    retailer: "amazon",
    title: "14\" side-mount drawer slides, pair",
    href: "https://www.amazon.com/s?k=14+inch+side+mount+drawer+slides",
    packQty: 1,
    packPrice: 12.99,
    lengthIn: 14,
    checkedAt: CHECK,
  },
  {
    catalogId: "drawer-slides-14",
    retailer: "homedepot",
    title: "14\" side-mount drawer slides",
    href: "https://www.homedepot.com/s/14%20inch%20side%20mount%20drawer%20slides",
    packQty: 1,
    packPrice: 14.98,
    lengthIn: 14,
    checkedAt: CHECK,
  },
  {
    catalogId: "drawer-slides-16",
    retailer: "amazon",
    title: "16\" side-mount drawer slides, pair",
    href: "https://www.amazon.com/dp/B0CLGQP8TL",
    asin: "B0CLGQP8TL",
    packQty: 1,
    packPrice: 12.99,
    lengthIn: 16,
    checkedAt: CHECK,
  },
  {
    catalogId: "drawer-slides-16",
    retailer: "homedepot",
    title: "16\" side-mount drawer slides",
    href: "https://www.homedepot.com/s/16%20inch%20side%20mount%20drawer%20slides",
    packQty: 1,
    packPrice: 14.98,
    lengthIn: 16,
    checkedAt: CHECK,
  },
  {
    catalogId: "drawer-slides-18",
    retailer: "amazon",
    title: "18\" side-mount drawer slides, pair",
    href: "https://www.amazon.com/s?k=18+inch+side+mount+drawer+slides",
    packQty: 1,
    packPrice: 14.99,
    lengthIn: 18,
    checkedAt: CHECK,
  },
  {
    catalogId: "drawer-slides-18",
    retailer: "homedepot",
    title: "18\" side-mount drawer slides",
    href: "https://www.homedepot.com/s/18%20inch%20side%20mount%20drawer%20slides",
    packQty: 1,
    packPrice: 16.98,
    lengthIn: 18,
    checkedAt: CHECK,
  },
  {
    catalogId: "drawer-slides-22",
    retailer: "amazon",
    title: "22\" side-mount drawer slides, pair",
    href: "https://www.amazon.com/s?k=22+inch+side+mount+drawer+slides",
    packQty: 1,
    packPrice: 16.99,
    lengthIn: 22,
    checkedAt: CHECK,
  },
  {
    catalogId: "drawer-slides-22",
    retailer: "homedepot",
    title: "22\" side-mount drawer slides",
    href: "https://www.homedepot.com/s/22%20inch%20side%20mount%20drawer%20slides",
    packQty: 1,
    packPrice: 19.98,
    lengthIn: 22,
    checkedAt: CHECK,
  },
  {
    catalogId: "cabinet-hinges",
    retailer: "amazon",
    title: "Soft-close concealed cabinet hinges, pair",
    href: "https://www.amazon.com/dp/B0D6W2VLFW",
    asin: "B0D6W2VLFW",
    // Sold as a pair. Buy quantity is pairs (one pair per door), not individual hinges.
    packQty: 1,
    packPrice: 8.99,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "outdoor-glue",
    retailer: "amazon",
    title: "Titebond III ultimate wood glue, 8 oz",
    href: "https://www.amazon.com/dp/B0002D4K1A",
    asin: "B0002D4K1A",
    packQty: 1,
    packPrice: 8.97,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "outdoor-screws",
    retailer: "amazon",
    title: "Exterior-coated wood screws",
    href: "https://www.amazon.com/dp/B09NNZB6M9",
    asin: "B09NNZB6M9",
    packQty: 1,
    packPrice: 12.99,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "outdoor-finish",
    retailer: "amazon",
    title: "Spar urethane exterior, 1 quart",
    href: "https://www.amazon.com/dp/B000C0140S",
    asin: "B000C0140S",
    packQty: 1,
    packPrice: 18.98,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "cabinet-bar-pulls",
    retailer: "amazon",
    title: "Cabinet bar pulls, 5 pack",
    href: "https://www.amazon.com/dp/B09TVX1TWZ",
    asin: "B09TVX1TWZ",
    packQty: 1,
    packPrice: 12.98,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "outdoor-glue",
    retailer: "amazon",
    title: "Titebond III ultimate wood glue, 8 oz",
    href: "https://www.amazon.com/dp/B0002D4K1A",
    asin: "B0002D4K1A",
    packQty: 1,
    packPrice: 8.97,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "outdoor-screws",
    retailer: "amazon",
    title: "Exterior-coated wood screws",
    href: "https://www.amazon.com/dp/B09NNZB6M9",
    asin: "B09NNZB6M9",
    packQty: 1,
    packPrice: 12.99,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "outdoor-finish",
    retailer: "amazon",
    title: "Spar urethane exterior, 1 quart",
    href: "https://www.amazon.com/dp/B000C0140S",
    asin: "B000C0140S",
    packQty: 1,
    packPrice: 18.98,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "cabinet-bar-pulls",
    retailer: "homedepot",
    title: "Cabinet bar pulls",
    href: "https://www.homedepot.com/s/cabinet%20bar%20pulls",
    packQty: 1,
    packPrice: 14.98,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "cup-pulls",
    retailer: "amazon",
    title: "3\" cup pulls, pack",
    href: "https://www.amazon.com/dp/B09TVX1TWZ",
    asin: "B09TVX1TWZ",
    packQty: 1,
    packPrice: 12.98,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "cup-pulls",
    retailer: "homedepot",
    title: "3\" cup pulls",
    href: "https://www.homedepot.com/s/3%20inch%20cup%20pulls",
    packQty: 1,
    packPrice: 14.98,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "coat-hooks",
    retailer: "amazon",
    title: "Coat hooks, pack",
    href: "https://www.amazon.com/s?k=coat+hooks+wall+mount+6+pack",
    packQty: 1,
    packPrice: 12.98,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "coat-hooks",
    retailer: "homedepot",
    title: "Coat hooks",
    href: "https://www.homedepot.com/s/coat%20hooks%20wall%20mount",
    packQty: 1,
    packPrice: 14.98,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "piano-hinge",
    retailer: "amazon",
    title: "Continuous piano hinge 1-1/2\" x 48\"",
    href: "https://www.amazon.com/s?k=continuous+piano+hinge+1-1%2F2+x+48",
    packQty: 1,
    packPrice: 14.98,
    lengthIn: 48,
    checkedAt: CHECK,
  },
  {
    catalogId: "piano-hinge",
    retailer: "homedepot",
    title: "Continuous piano hinge",
    href: "https://www.homedepot.com/s/continuous%20piano%20hinge",
    packQty: 1,
    packPrice: 16.98,
    lengthIn: 48,
    checkedAt: CHECK,
  },
  {
    catalogId: "lid-stay",
    retailer: "amazon",
    title: "Toy chest lid support / lid stay",
    href: "https://www.amazon.com/s?k=toy+chest+lid+support+lid+stay",
    packQty: 1,
    packPrice: 9.98,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "lid-stay",
    retailer: "homedepot",
    title: "Lid support / lid stay",
    href: "https://www.homedepot.com/s/lid%20support%20lid%20stay",
    packQty: 1,
    packPrice: 11.98,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "utility-hinges",
    retailer: "amazon",
    title: "3\" utility hinges, pair",
    href: "https://www.amazon.com/s?k=3+inch+utility+hinges",
    packQty: 2,
    packPrice: 5.98,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "utility-hinges",
    retailer: "homedepot",
    title: "3\" utility hinges",
    href: "https://www.homedepot.com/s/3%20inch%20utility%20hinges",
    packQty: 2,
    packPrice: 4.98,
    lengthIn: 0,
    checkedAt: CHECK,
  },

  {
    catalogId: "shelf-pins",
    retailer: "amazon",
    title: '3/16" shelf pins, 50 pack',
    href: "https://www.amazon.com/s?k=3%2F16%22+shelf+pins",
    packQty: 50,
    packPrice: 6.49,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "closet-rod-sockets",
    retailer: "homedepot",
    title: "Closet rod sockets / flanges, pair",
    href: "https://www.homedepot.com/s/closet%20rod%20sockets",
    packQty: 2,
    packPrice: 7.98,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "closet-rod-sockets",
    retailer: "amazon",
    title: "Closet rod sockets flanges pair",
    href: "https://www.amazon.com/s?k=closet+rod+sockets+flanges",
    packQty: 2,
    packPrice: 8.49,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "structural-screws",
    retailer: "homedepot",
    title: "GRK structural / RSS screws",
    href: "https://www.homedepot.com/s/GRK%20RSS%20structural%20screws",
    packQty: 1,
    packPrice: 18.97,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "structural-screws",
    retailer: "amazon",
    title: "GRK RSS structural screws",
    href: "https://www.amazon.com/s?k=GRK+RSS+structural+screws",
    packQty: 1,
    packPrice: 19.99,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "tapcon",
    retailer: "homedepot",
    title: "Tapcon concrete screws",
    href: "https://www.homedepot.com/s/Tapcon%20concrete%20screws",
    packQty: 1,
    packPrice: 12.48,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "flashing-tape",
    retailer: "homedepot",
    title: "Window flashing tape / sill pan",
    href: "https://www.homedepot.com/s/window%20flashing%20tape%20pan",
    packQty: 1,
    packPrice: 17.98,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "shims",
    retailer: "homedepot",
    title: "Wood shims, bundle",
    href: "https://www.homedepot.com/s/wood%20shims",
    packQty: 1,
    packPrice: 3.98,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "framing-nails",
    retailer: "homedepot",
    title: "16d framing nails",
    href: "https://www.homedepot.com/s/16d%20framing%20nails",
    packQty: 1,
    packPrice: 9.97,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "window-foam",
    retailer: "homedepot",
    title: "Low-expansion window foam",
    href: "https://www.homedepot.com/s/low%20expansion%20window%20foam",
    packQty: 1,
    packPrice: 7.48,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "window-unit",
    retailer: "homedepot",
    title: "Andersen replacement / new-construction window",
    href: "https://www.homedepot.com/s/Andersen%2036x48%20double%20hung%20window",
    packQty: 1,
    packPrice: 289,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "vanity-mirror",
    retailer: "amazon",
    title: "Vanity wall mirror",
    href: "https://www.amazon.com/s?k=vanity+wall+mirror+22x16",
    packQty: 1,
    packPrice: 39.99,
    lengthIn: 0,
    checkedAt: CHECK,
  },
  {
    catalogId: "lumber-2x6-8",
    retailer: "homedepot",
    title: "2x6x8 kiln-dried framing lumber",
    href: "https://www.homedepot.com/s/2x6x8%20framing%20lumber",
    packQty: 1,
    packPrice: 8.75,
    lengthIn: 96,
    checkedAt: CHECK,
  },
  {
    catalogId: "lumber-2x8-8",
    retailer: "homedepot",
    title: "2x8x8 kiln-dried framing lumber",
    href: "https://www.homedepot.com/s/2x8x8%20framing%20lumber",
    packQty: 1,
    packPrice: 11.48,
    lengthIn: 96,
    checkedAt: CHECK,
  },
  {
    catalogId: "lumber-2x10-8",
    retailer: "homedepot",
    title: "2x10x8 kiln-dried framing lumber",
    href: "https://www.homedepot.com/s/2x10x8%20framing%20lumber",
    packQty: 1,
    packPrice: 16.87,
    lengthIn: 96,
    checkedAt: CHECK,
  },
  {
    catalogId: "lumber-2x12-8",
    retailer: "homedepot",
    title: "2x12x8 kiln-dried framing lumber",
    href: "https://www.homedepot.com/s/2x12x8%20framing%20lumber",
    packQty: 1,
    packPrice: 22,
    lengthIn: 96,
    checkedAt: CHECK,
  },
  {
    catalogId: "lumber-2x10-10",
    retailer: "homedepot",
    title: "2x10x10 kiln-dried framing lumber",
    href: "https://www.homedepot.com/s/2x10x10%20framing%20lumber",
    packQty: 1,
    packPrice: 24,
    lengthIn: 120,
    checkedAt: CHECK,
  },
  {
    catalogId: "lumber-2x12-10",
    retailer: "homedepot",
    title: "2x12x10 kiln-dried framing lumber",
    href: "https://www.homedepot.com/s/2x12x10%20framing%20lumber",
    packQty: 1,
    packPrice: 32,
    lengthIn: 120,
    checkedAt: CHECK,
  },
  {
    catalogId: "plywood-1-2-4x8",
    retailer: "homedepot",
    title: '1/2" x 4x8 plywood',
    href: "https://www.homedepot.com/s/1%2F2%20inch%204x8%20plywood",
    packQty: 1,
    packPrice: 42,
    lengthIn: 96,
    widthIn: 48,
    thickIn: 0.5,
    checkedAt: CHECK,
  },
  {
    catalogId: "prehung-door",
    retailer: "homedepot",
    title: "36x80 prehung interior door",
    href: "https://www.homedepot.com/s/36x80%20prehung%20interior%20door",
    packQty: 1,
    packPrice: 189,
    lengthIn: 80,
    widthIn: 36,
    checkedAt: CHECK,
  },
  {
    catalogId: "plywood-1-4-4x8",
    retailer: "homedepot",
    title: "1/4\" x 4x8 sanded plywood",
    href: "https://www.homedepot.com/s/1%2F4%20inch%204x8%20plywood",
    packQty: 1,
    packPrice: 24.98,
    lengthIn: 96,
    widthIn: 48,
    thickIn: 0.25,
    checkedAt: CHECK,
  },
  {
    catalogId: "plywood-1-4-4x10",
    retailer: "homedepot",
    title: "1/4\" x 4x10 sanded plywood",
    href: "https://www.homedepot.com/s/1%2F4%20inch%204x10%20plywood",
    packQty: 1,
    packPrice: 34.98,
    lengthIn: 120,
    widthIn: 48,
    thickIn: 0.25,
    checkedAt: CHECK,
  },
  {
    catalogId: "plywood-3-4-4x10",
    retailer: "homedepot",
    title: "3/4\" x 4x10 sanded plywood",
    href: "https://www.homedepot.com/s/3%2F4%20inch%204x10%20plywood",
    packQty: 1,
    packPrice: 72,
    lengthIn: 120,
    widthIn: 48,
    thickIn: 0.75,
    checkedAt: CHECK,
  },
  {
    catalogId: "lumber-1x6-8",
    retailer: "homedepot",
    title: "1 in. x 6 in. x 8 ft. Premium Kiln-Dried Square Edge Whitewood Common Board",
    href: "https://www.homedepot.com/p/1-in-x-6-in-x-8-ft-Premium-Kiln-Dried-Square-Edge-Whitewood-Common-Softwood-Boards-Board-914770/100028725",
    packQty: 1,
    packPrice: 14.68,
    lengthIn: 96,
    widthIn: 5.5,
    thickIn: 0.75,
    checkedAt: "2026-11-17",
  },
  {
    catalogId: "lumber-1x6-8",
    retailer: "lowes",
    title: "RELIABILT 1-in x 6-in x 8-ft #2 S4S Whitewood Common Board",
    href: "https://www.lowes.com/pd/RELIABILT-1-in-x-6-in-x-8-ft-Unfinished-Pine-Board/1001067086",
    packQty: 1,
    packPrice: 14.68,
    lengthIn: 96,
    widthIn: 5.5,
    thickIn: 0.75,
    checkedAt: "2026-11-17",
  },
  {
    catalogId: "lumber-1x8-8",
    retailer: "lowes",
    title: "RELIABILT 1-in x 8-in x 8-ft #2 S4S Whitewood Common Board",
    href: "https://www.lowes.com/pd/RELIABILT-1-in-x-8-in-x-8-ft-Unfinished-Pine-Board/1001067166",
    packQty: 1,
    packPrice: 20.48,
    lengthIn: 96,
    widthIn: 7.25,
    thickIn: 0.75,
    checkedAt: "2026-11-17",
  },
  {
    catalogId: "lumber-1x10-8",
    retailer: "homedepot",
    title: "1 in. x 10 in. x 8 ft. Pine Common Board",
    href: "https://www.homedepot.com/p/1-in-x-10-in-x-8-ft-Pine-Common-Board-769887210413/334772962",
    packQty: 1,
    packPrice: 24.23,
    lengthIn: 96,
    widthIn: 9.25,
    thickIn: 0.75,
    checkedAt: "2026-11-17",
  },
  {
    catalogId: "lumber-1x10-8",
    retailer: "lowes",
    title: "RELIABILT 1-in x 10-in x 8-ft #2 S4S Whitewood Common Board",
    href: "https://www.lowes.com/pd/RELIABILT-1-in-x-10-in-x-8-ft-Pine-Board/1001067248",
    packQty: 1,
    packPrice: 25.62,
    lengthIn: 96,
    widthIn: 9.25,
    thickIn: 0.75,
    checkedAt: "2026-11-17",
  },
  {
    catalogId: "lumber-1x12-8",
    retailer: "homedepot",
    title: "1 in. x 12 in. x 8 ft. Premium Kiln-Dried Square Edge Whitewood Common Board",
    href: "https://www.homedepot.com/p/1-in-x-12-in-x-8-ft-Premium-Kiln-Dried-Square-Edge-Whitewood-Common-Softwood-Board-458538/100055946",
    packQty: 1,
    packPrice: 30.73,
    lengthIn: 96,
    widthIn: 11.25,
    thickIn: 0.75,
    checkedAt: "2026-11-17",
  },
  {
    catalogId: "lumber-1x12-8",
    retailer: "lowes",
    title: "RELIABILT 1-in x 12-in x 8-ft #2 S4S Whitewood Common Board",
    href: "https://www.lowes.com/pd/RELIABILT-1-in-x-12-in-x-8-ft-Unfinished-Pine-Board/1001067316",
    packQty: 1,
    packPrice: 30.73,
    lengthIn: 96,
    widthIn: 11.25,
    thickIn: 0.75,
    checkedAt: "2026-11-17",
  },
];

const RETAILER_LABEL: Record<ListingOffer["retailer"], string> = {
  amazon: "Amazon",
  homedepot: "Home Depot",
  lowes: "Lowe's",
  walmart: "Walmart",
};

function sameSize(a: ListingOffer, b: { lengthIn?: number; widthIn?: number; thickIn?: number }) {
  const close = (x?: number, y?: number) => {
    if (x == null || y == null || x === 0 || y === 0) return true;
    return Math.abs(x - y) / Math.max(x, y) <= 0.12;
  };
  return close(a.lengthIn, b.lengthIn) && close(a.widthIn, b.widthIn) && close(a.thickIn, b.thickIn);
}

/** Turn catalogId kebab (coat-hooks) into shop-readable title (Coat hooks). */
export function humanizeCatalogSlug(id: string): string {
  const parts = id.split(/[-_]+/).filter(Boolean);
  if (!parts.length) return id;
  return parts
    .map((w, i) => (i === 0 ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase()))
    .join(" ");
}

/**
 * Cheapest first, any store: total for the amount needed, then price per piece, then the smaller
 * pack, then product title. Only when every one of those ties (same product, same price at several
 * stores) does the store name decide, A to Z, so the order is stable. Never a store preference.
 */
export function compareOffersByPrice(
  a: Pick<ShopOffer, "lineTotal" | "unitPrice" | "packQty" | "title" | "retailer">,
  b: Pick<ShopOffer, "lineTotal" | "unitPrice" | "packQty" | "title" | "retailer">,
): number {
  return (
    a.lineTotal - b.lineTotal ||
    a.unitPrice - b.unitPrice ||
    a.packQty - b.packQty ||
    a.title.localeCompare(b.title, "en") ||
    RETAILER_LABEL[a.retailer as ListingOffer["retailer"]].localeCompare(
      RETAILER_LABEL[b.retailer as ListingOffer["retailer"]],
      "en",
    )
  );
}

export function sortOffersByPrice<T extends Pick<ShopOffer, "lineTotal" | "unitPrice" | "packQty" | "title" | "retailer">>(
  offers: T[],
): T[] {
  return offers
    .map((o, i) => ({ o, i }))
    .sort((x, y) => compareOffersByPrice(x.o, y.o) || x.i - y.i)
    .map((x) => x.o);
}

/**
 * Pieces one purchase holds. A title that names the pack ("5 pack", "pack of 5", "knobs, 4-pack") is that
 * purchase unit when the row stored 1. A row that already records packQty > 1 keeps it (a 50-pack of pins,
 * an 8-pack of fittings). "50 count" is not a pack word: a box line already counts boxes.
 */
export function purchasePackQty(offer: { packQty: number; title?: string }): number {
  const title = offer.title ?? "";
  const named = title.match(/\b(\d+)\s*-?\s*packs?\b/i) ?? title.match(/\bpacks?\s+of\s+(\d+)\b/i);
  const n = named ? Number(named[1]) : 0;
  if (n > 1 && !(offer.packQty > 1)) return n;
  return Math.max(1, offer.packQty || 1);
}

function packCountIn(text: string): number | null {
  let t = text;
  try {
    t = decodeURIComponent(text);
  } catch {
    /* keep the raw text */
  }
  const named = t.match(/(\d+)\s*[-+]?\s*packs?\b/i) ?? t.match(/\bpacks?\s+of\s+(\d+)\b/i);
  const n = named ? Number(named[1]) : 0;
  return n > 1 ? n : null;
}

/**
 * The one pack count for a hardware id whose listings all stored packQty 1.
 * The count is a number glued to the word pack (title or link), or, when the title
 * only says "pack", the pack that same product already names. Null when an offer
 * already records its own pack, or when no single count is named. A leading size
 * ("3\" cup pulls, pack") is not a count: the digit has to sit against the word pack.
 */
export function listedHardwarePack(catalogId: string): number | null {
  const rows = LISTINGS.filter((o) => o.catalogId === catalogId);
  if (!rows.length || rows.some((r) => r.packQty > 1)) return null;
  const own = [...new Set(rows.flatMap((r) => [packCountIn(r.title), packCountIn(r.href)].filter((n): n is number => n != null)))];
  if (own.length === 1) return own[0];
  if (own.length > 1) return null;
  const saysPack = rows.some((r) => /\bpacks?\b/i.test(r.title) || /\bpacks?\b/i.test(safeDecode(r.href)));
  if (!saysPack) return null;
  const asins = new Set(rows.map((r) => r.asin).filter((a): a is string => Boolean(a)));
  const sib = LISTINGS.filter((o) => o.asin && asins.has(o.asin) && o.catalogId !== catalogId);
  const counts = [...new Set(sib.flatMap((r) => [packCountIn(r.title), packCountIn(r.href), r.packQty > 1 ? r.packQty : null].filter((n): n is number => n != null)))];
  return counts.length === 1 ? counts[0] : null;
}

function safeDecode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

/** Packs to buy so `piecesNeeded` pieces are covered. At least one pack. */
export function packsForPieces(piecesNeeded: number, packQty: number): number {
  return Math.max(1, Math.ceil(Math.max(0, piecesNeeded) / Math.max(1, packQty)));
}

/** The shortest stock length a catalog id is sold in (the only piano hinge is 48"). 0 when none is listed. */
export function catalogLengthIn(catalogId: string): number {
  const lens = LISTINGS.filter((o) => o.catalogId === catalogId && o.lengthIn > 0).map((o) => o.lengthIn);
  return lens.length ? Math.min(...lens) : 0;
}

export function offersFor(
  catalogId: string,
  piecesNeeded: number,
  dims?: { lengthIn?: number; widthIn?: number; thickIn?: number },
): PricedOffer[] {
  let rows = LISTINGS.filter((o) => o.catalogId === catalogId).filter((o) =>
    dims ? sameSize(o, dims) : true,
  );
  const fromListings = rows.length > 0;
  // A fitting with no checked listing shows no offer. Do not borrow the plain tee or invent a price.
  if (!rows.length && /^pvc-(?:4-way-tee|5-way-cross|6-way-cross|cross|cap)$/.test(catalogId)) return [];
  if (!rows.length) {
    const item = getCatalogItem(catalogId);
    const q = item?.searchQuery || item?.name || humanizeCatalogSlug(catalogId);
    const pack = item?.unitsPerPack ?? 1;
    const recycled =
      item?.unitCostUsd === 0 ||
      item?.category === "recycled" ||
      item?.category === "paper_tube" ||
      (item?.tags ?? []).includes("recycled");
    const piece = Boolean(item?.id.startsWith("piece-"));
    const known = item?.unitCostUsd;
    // No catalog price stays no price. Do not invent the same number at every store.
    const price = piece ? (known ?? 0) : recycled ? 0 : known != null && known > 0 ? known * pack : 0;
    rows = shopLinks(q, item?.asin).map((l) => ({
      catalogId,
      retailer: l.retailer,
      // Prefer catalog name; never surface bare kebab catalogId as the shop title.
      title: item?.name ?? (q === catalogId ? humanizeCatalogSlug(catalogId) : q),
      href: l.href,
      asin: item?.asin,
      packQty: pack,
      packPrice: price,
      lengthIn: item?.dims.length ?? 0,
      widthIn: item?.dims.width,
      thickIn: item?.dims.thickness,
      checkedAt: CHECK,
    }));
  }
  const sale = hardwareSale(catalogId);
  const priced = rows.map((o) => {
    // One basis for the id: a pack item's every offer sells that many pieces at its pack price.
    const pack = sale.basis === "pack" ? Math.max(1, sale.piecesPerPack) : purchasePackQty(o);
    const packsNeeded = packsForPieces(piecesNeeded, pack);
    const href = outboundHref(
      o.retailer === "amazon"
        ? o.asin
          ? affiliateUrl({ query: o.title, asin: o.asin, retailer: "amazon" })
          : o.href
        : o.href,
    );
    return {
      ...o,
      href,
      packQty: pack,
      unitPrice: o.packPrice / pack,
      packsNeeded,
      lineTotal: packsNeeded * o.packPrice,
      best: false,
    };
  });
  const ordered = sortOffersByPrice(priced);
  // "Best" means the cheapest checked listing for the amount needed. Rows priced from a catalog
  // estimate (every store the same number, search links only) have no real cheapest, so no Best.
  if (fromListings && ordered[0]) ordered[0].best = true;
  return ordered;
}

export function retailerLabel(id: ListingOffer["retailer"]) {
  return RETAILER_LABEL[id];
}

/** Affiliate disclosure for the Buy list — empty string when no affiliate ID is active. */
export function tagNote() {
  return affiliateDisclosure();
}

function guessCatalogId(line: BomLine): string | null {
  if (line.catalogId?.startsWith("piece-")) return line.catalogId;
  // Exterior package rows (Titebond III, exterior screws, finish, glides, liner) shop by their own search.
  if (line.catalogId?.startsWith("outdoor-")) return line.catalogId;
  if (line.catalogId) {
    // A fitting keeps its own id. A 4-way tee is not the plain tee, and a cross is not one either.
    if (/^pvc-(?:4-way-tee|5-way-cross|6-way-cross|cross|cap)$/.test(line.catalogId)) return line.catalogId;
    if (LISTINGS.some((o) => o.catalogId === line.catalogId)) return line.catalogId;
    if (FORGE_CATALOG.some((c) => c.id === line.catalogId)) return line.catalogId;
  }
  const hay = `${line.name} ${line.searchQuery ?? ""}`.toLowerCase();
  if (/popsicle|craft stick/.test(hay) && /jumbo|6.?inch/.test(hay)) return "popsicle-jumbo";
  if (/popsicle|craft stick/.test(hay)) return "popsicle-standard";
  if (/toothpick/.test(hay)) return "toothpick";
  if (/skewer/.test(hay)) return "bamboo-skewer-12";
  if (/paper towel/.test(hay)) return "paper-towel-roll";
  if (/straw/.test(hay)) return "straw-plastic";
  if (/4\s*[x×]\s*4|four by four/.test(hay)) return "lumber-4x4-8";
  if (/2\s*[x×]\s*12/.test(hay)) return /2\s*[x×]\s*12\s*[x×]\s*10|10\s*(?:ft|foot|feet)|\b120\b/.test(hay) ? "lumber-2x12-10" : "lumber-2x12-8";
  if (/2\s*[x×]\s*10/.test(hay)) return /2\s*[x×]\s*10\s*[x×]\s*10|10\s*(?:ft|foot|feet)|\b120\b/.test(hay) ? "lumber-2x10-10" : "lumber-2x10-8";
  if (/2\s*[x×]\s*2|two by two/.test(hay)) return "lumber-2x2-8";
  if (/2\s*[x×]\s*8/.test(hay)) return "lumber-2x8-8";
  if (/2\s*[x×]\s*6/.test(hay)) return "lumber-2x6-8";
  if (/1\s*[x×]\s*12(?!\d)|one by twelve/.test(hay)) return "lumber-1x12-8";
  if (/1\s*[x×]\s*10(?!\d)|one by ten/.test(hay)) return "lumber-1x10-8";
  if (/1\s*[x×]\s*8(?!\d)|one by eight/.test(hay)) return "lumber-1x8-8";
  if (/1\s*[x×]\s*6(?!\d)|one by six/.test(hay)) return "lumber-1x6-8";
  if (/1\s*[x×]\s*3(?!\d)|one by three/.test(hay)) return "lumber-1x3-8";
  if (/1\s*[x×]\s*2(?!\d)|one by two/.test(hay)) return "lumber-1x2-8";
  if (/2\s*[x×]\s*4|two by four|stud/.test(hay)) return "lumber-2x4-8";
  if (/foam board|foamcore|foam-board/.test(hay)) return "foam-board-20x30";
  if (/cardboard/.test(hay)) return "cardboard-corrugated-sheet";
  // Edge banding before plywood — searchQuery may say "plywood birch" for the veneer match.
  if (/edge.?band|iron.?on.?band|\bbanding\b/.test(hay)) return "edge-banding";
  if (/1\s*\/\s*2|½|half(?:\s|-)?inch|header\s*spacer/.test(hay) && /ply|spacer/.test(hay)) return "plywood-1-2-4x8";
  // Thin backer before generic plywood. 4×10 before 4×8 so a 102" face is not sold as a 4×8.
  if (/1\/4|quarter.?inch|backer/.test(hay) && /ply/.test(hay)) {
    if (/4\s*[x×]\s*10/.test(hay)) return "plywood-1-4-4x10";
    return "plywood-1-4-4x8";
  }
  if (/plywood/.test(hay)) {
    if (/4\s*[x×]\s*10/.test(hay)) return "plywood-3-4-4x10";
    return "plywood-3-4-4x8";
  }
  if (/solvent|pvc cement/.test(hay)) return "pvc-cement";
  if (/pvc/.test(hay) && /3-way|side[- ]?outlet/.test(hay)) return "pvc-side-outlet";
  if (/pvc/.test(hay) && /4-way tee/.test(hay)) return "pvc-4-way-tee";
  if (/pvc/.test(hay) && /5-way cross/.test(hay)) return "pvc-5-way-cross";
  if (/pvc/.test(hay) && /6-way cross/.test(hay)) return "pvc-6-way-cross";
  if (/pvc/.test(hay) && /\bcaps?\b/.test(hay)) return "pvc-cap";
  if (/pvc/.test(hay) && /\bcross\b/.test(hay)) return "pvc-cross";
  if (/pvc tee|\btee\b/.test(hay) && /pvc|slip/.test(hay)) return "pvc-tee";
  if (/45/.test(hay) && /elbow|pvc/.test(hay)) return "pvc-elbow-45";
  if (/elbow/.test(hay) && /pvc/.test(hay)) return "pvc-elbow-90";
  if (/coupling|coupler/.test(hay) && /pvc/.test(hay)) return "pvc-coupling";
  if (/pvc|schedule 40/.test(hay)) return "pvc-3-4-sch40";
  if (/dowel/.test(hay)) return "dowel-1-2-36";
  if (/titebond|wood glue|\bglue\b/.test(hay)) return "glue";
  if (/rubber\s*bands?/.test(hay)) return "rubber-bands";
  if (/paper\s*fasteners?/.test(hay)) return "paper-fasteners";
  if (/chipboard/.test(hay)) return "chipboard-sheet";
  if (/sawtooth/.test(hay)) return "sawtooth-hanger";
  if (/acrylic sheet|plexiglass/.test(hay)) return "acrylic-sheet";
  if (/picture-frame glass|frame glass/.test(hay)) return "frame-glass";
  if (/sisal/.test(hay)) return "sisal-rope";
  if (/packing tape|duct tape|\btape\b/.test(hay)) return "tape-packing";
  // Structural / lag BEFORE generic wood screws ("Structural wood screws / lag" contains both)
  if (/grk|structural|lag|rss|tapcon|masonry/.test(hay)) {
    if (/tapcon|masonry|concrete/.test(hay)) return "tapcon";
    return "structural-screws";
  }
  if (/#8|wood screw/.test(hay)) return "screws-8";
  if (/slide/.test(hay)) {
    if (/\b22\b/.test(hay)) return "drawer-slides-22";
    if (/\b18\b/.test(hay)) return "drawer-slides-18";
    for (const n of [14, 12, 10]) if (new RegExp(`\\b${n}\\b`).test(hay)) return `drawer-slides-${n}`;
    return "drawer-slides-16";
  }
  // Hardware class match — piano / lid-stay / utility before soft-close concealed.
  const hw = hardwareCatalogIdFromHay(hay);
  if (hw) return hw;
  if (/shelf pin/.test(hay)) return "shelf-pins";
  if (/closet rod/.test(hay) && !/socket|flange/.test(hay)) return "closet-rod";
  if (/rod socket|rod flange|closet rod socket/.test(hay)) return "closet-rod-sockets";
  if (/flashing|sill pan/.test(hay)) return "flashing-tape";
  if (/shim/.test(hay)) return "shims";
  if (/16d|framing nail/.test(hay)) return "framing-nails";
  if (/foam/.test(hay) && /window|expansion/.test(hay)) return "window-foam";
  if (/\bwindow\b/.test(hay) && /andersen|pella|hung|casement|unit|awning|hopper|slider|picture/.test(hay)) {
    if (/to order/.test(hay)) return line.catalogId ?? null;
    return "window-unit";
  }
  if (/prehung|exterior door|interior door|french door|\bdoor\b/.test(hay) && !/cabinet|vanity|closet/.test(hay)) {
    const sized = hay.match(/(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)/);
    if (sized && (sized[1] !== "36" || sized[2] !== "80")) return line.catalogId ?? null;
    return "prehung-door";
  }
  if (/mirror/.test(hay)) return "vanity-mirror";
  return line.catalogId ?? null;
}

/** Store search links priced at an estimate (no checked listing, so no "Best"). */
export function estimateOffers(query: string, qty: number, lineTotal: number): ShopOffer[] {
  // Sold by the piece (a board): "8 × ~$20.00", not one pack of 8 at the line total.
  const n = Math.max(1, Math.round(qty));
  const each = lineTotal / n;
  return searchOffers(query, undefined, 1, each).map((o) => ({ ...o, packQty: 1, packPrice: each, unitPrice: each, packsNeeded: n, lineTotal }));
}

function searchOffers(
  query: string,
  asin: string | undefined,
  qty: number,
  fallbackPackPrice?: number,
): ShopOffer[] {
  const links = shopLinks(query, asin);
  // Honest fallback: use BOM estimatedCost when no LISTINGS SKU — never fake index-as-price blanks.
  const packPrice = fallbackPackPrice != null && fallbackPackPrice > 0 ? fallbackPackPrice : 0;
  const packQty = Math.max(1, qty);
  const title =
    /^[a-z0-9]+(?:-[a-z0-9]+)+$/.test(query.trim()) ? humanizeCatalogSlug(query.trim()) : query;
  // Search links only: every store shows the same estimate, so none is marked Best.
  const offers: ShopOffer[] = links.map((l) => ({
    retailer: l.retailer,
    label: l.label,
    title,
    href: outboundHref(l.href),
    packQty,
    packPrice,
    unitPrice: packPrice / packQty,
    packsNeeded: 1,
    lineTotal: packPrice,
    best: false,
    checkedAt: CHECK,
  }));
  return sortOffersByPrice(offers);
}

/**
 * A Buy row named for a species ("Walnut 1×3", "Cedar 1×6") shares its board id with the pine board of the same
 * size, and every listing for that id is pine. Such a row is priced as its species, never from those listings:
 * - the board size has a catalog price: the species estimate per 1×4, scaled by the real face (as before);
 * - else a checked listing for this species and board (cedar 1×6): that listing;
 * - else the board size has a checked pine listing: the species estimate, scaled the same way;
 * - else no price, and the store search names the species.
 * Null for a row that is not a named non-pine species board. One rule for every pass that prices Buy.
 */
export function speciesBoardLine(line: BomLine, id: string | null | undefined): BomLine | null {
  const species = speciesOfBoardLabel(line.name);
  const item = id ? getCatalogItem(id) : undefined;
  if (!species || species.id === "pine" || !item || item.category !== "lumber") return null;
  const face = item.dims.width ?? 3.5;
  const thick = item.dims.height ?? 0.75;
  const size = line.name.match(/([1-4])\s*[×x]\s*(\d+)/)?.slice(1).join("x") ?? "1x4";
  const query = `${species.display} ${size} ${thick >= 3 ? "post" : "board"} 8 ft`;
  const catalogSold = item.unitCostUsd != null && item.unitCostUsd > 0;
  const checked = species.id === "cedar" ? CEDAR[item.id] : undefined;
  const listed = LISTINGS.some((o) => o.catalogId === item.id && o.packPrice > 0);
  const per1x4 = speciesBoardUsd(species);
  const qty = line.quantity;
  if (qty > 0 && per1x4 != null && (catalogSold || (!checked && listed))) {
    const each = Math.round(per1x4 * ((face * thick) / (3.5 * 0.75)) * 100) / 100;
    const total = Math.round(each * qty * 100) / 100;
    return { ...line, catalogId: item.id, estimatedCost: total, searchQuery: query, offers: estimateOffers(query, qty, total) };
  }
  if (qty > 0 && checked && checked.packPrice > 0) {
    const { offers, lineTotal } = checkedOffer(checked, qty);
    const notes = line.notes?.replace(/ · No price — plus unpriced items/g, "");
    return { ...line, catalogId: item.id, estimatedCost: lineTotal, offers, searchQuery: query, ...(notes != null ? { notes } : {}) };
  }
  return { ...line, catalogId: item.id, estimatedCost: undefined, searchQuery: query, offers: searchOffers(query, line.asin, Math.max(1, qty), undefined) };
}

export function decorateBom(lines: BomLine[]): BomLine[] {
  return lines.map((line) => {
    const id = guessCatalogId(line);
    const species = speciesBoardLine(line, id);
    if (species) return species;
    const item = id ? getCatalogItem(id) : undefined;
    const hasListings = Boolean(id && LISTINGS.some((o) => o.catalogId === id));
    // Orphan catalogId (no LISTINGS, no FORGE item) must not synthesize kebab titles / $9.99 —
    // fall through to searchOffers with BOM name + estimatedCost.
    const canPriceFromCatalog = Boolean(id && (hasListings || item));
    const prim = item ? toPrimitive(item) : undefined;
    // "13 packs of 100" is 1,300 pieces: the plural is matched too, or a 1,000-count listing would sell 13 sticks' worth.
    const packMatch = line.unit.match(/\bpacks? of (\d+)/i);
    // A whole-stock line says how many pieces it uses ("7 packs of 250 (1570 pieces used)"): the listing buys for those,
    // not for the catalog packs rounded up (1,750 would be 3 × 800 where 2 × 800 holds 1,570). Sheet lines count parts cut.
    const usedMatch = item?.formFactor === "sheet" ? null : line.unit.match(/\((\d+) [a-z ]*used\)/i);
    const pieces = usedMatch ? parseInt(usedMatch[1], 10) : packMatch ? line.quantity * parseInt(packMatch[1], 10) : line.quantity;
    // #8 screw Buy lines name the length; match listings by that length (1", 1-1/4", 2-1/2").
    const screwLen = /#8|wood screw/i.test(line.name)
      ? (() => {
          const m = line.name.match(/[×x]\s*(\d+(?:[- ]\d+\/\d+)?|\d+\/\d+)\s*"/i);
          if (!m) return null;
          const tok = m[1].trim();
          const mixed = tok.match(/^(\d+)[- ](\d+)\/(\d+)$/);
          const fr = tok.match(/^(\d+)\/(\d+)$/);
          if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
          if (fr) return Number(fr[1]) / Number(fr[2]);
          const n = Number(tok);
          return n > 0 && n < 12 ? n : null;
        })()
      : null;
    const dims =
      screwLen != null
        ? { lengthIn: screwLen }
        : prim
          ? { lengthIn: prim.length, widthIn: prim.width, thickIn: prim.height }
          : undefined;
    const priced = canPriceFromCatalog
      ? offersFor(id!, Math.max(1, pieces), dims)
      : [];
    // A line whose unit is already "pack" / "packs" counted purchase units (2 packs of shelf pins). Do not
    // divide that count by the pieces in the pack again: 2 packs price as 2.
    const barePack = /^\s*packs?\s*$/i.test(line.unit);
    // A line bought in packs of N prices each listing as a pack: packs = ceil(count / N), never one per item.
    const packN = packMatch ? parseInt(packMatch[1], 10) : 0;
    const packed = priced.map((o) => {
      if (barePack) {
        const packsNeeded = Math.max(1, Math.round(line.quantity));
        if (packsNeeded === o.packsNeeded) return o;
        return { ...o, packsNeeded, lineTotal: Math.round(o.packPrice * packsNeeded * 100) / 100 };
      }
      if (!(packN > 1 && o.packQty === 1)) return o;
      const packsNeeded = Math.ceil(pieces / packN);
      return { ...o, packQty: packN, unitPrice: o.packPrice / packN, packsNeeded, lineTotal: Math.round(o.packPrice * packsNeeded * 100) / 100 };
    });
    const low = Math.min(...packed.map((o) => o.lineTotal).filter((t) => t > 0));
    const repriced = packed.some((o, i) => o !== priced[i]) ? packed.map((o) => ({ ...o, best: o.lineTotal === low })) : priced;
    let offers: ShopOffer[] = repriced.map((o) => ({
      retailer: o.retailer,
      label: retailerLabel(o.retailer as ShopRetailer),
      title: o.title,
      href: outboundHref(o.href),
      packQty: o.packQty,
      packPrice: o.packPrice,
      unitPrice: o.unitPrice,
      packsNeeded: o.packsNeeded,
      lineTotal: o.lineTotal,
      best: o.best,
      checkedAt: o.checkedAt,
      quote:
        item?.id.startsWith("piece-") && !(item.unitCostUsd != null && item.unitCostUsd > 0)
          ? item.unitCostUsd === 0
            ? "owned"
            : "search"
          : undefined,
    }));
    if (!offers.length) {
      offers = searchOffers(
        line.searchQuery || line.name,
        line.asin,
        Math.max(1, line.quantity),
        line.estimatedCost,
      );
    }
    const best = offers.find((o) => o.best) ?? offers[0];
    return {
      ...line,
      catalogId: id ?? line.catalogId,
      asin: line.asin ?? priced.find((o) => o.asin)?.asin,
      estimatedCost: best && best.lineTotal > 0 ? best.lineTotal : line.estimatedCost,
      offers,
    };
  });
}

/**
 * C12 (store terms follow the Buy name): every store search a Buy row links to (Amazon, Home Depot, Lowe's,
 * Walmart, and the "Also at" stores) searches the row's own Buy name. A catalog href or an earlier searchQuery can
 * no longer drift from what the row says ('3/16" shelf pins' searching "5mm shelf pins"). Product links (an Amazon
 * /dp/ ASIN, a store product page) are a fixed item, not a search, and stay as they are. Prices are untouched.
 */

/**
 * The search phrase for a Buy row: its display name. A worded aside ("(backer)", "(waterproof, exterior)") is dropped;
 * a measured one keeps its words ("1×4 Board (8 ft)" → "1x4 Board 8 ft"). "×" is typed as a plain x. Spaces collapsed.
 */
export function buyQuery(name: string): string {
  return name
    .replace(/\s*\(([^)]*)\)/g, (_m, inner: string) => (/\d/.test(inner) ? ` ${inner}` : ""))
    // Stores search a plain x ("1x6"), the same size the row says as "1×6".
    .replace(/×/g, "x")
    .replace(/\s+/g, " ")
    .trim();
}

/** The raw store URL behind an href (an Impact wrapper carries it URL-encoded in a query param). */
export function rawStoreHref(href: string): string {
  if (storeOf(href) !== "other") return href;
  try {
    for (const val of new URL(href).searchParams.values()) if (storeOf(val) !== "other") return val;
  } catch {
    /* not a URL */
  }
  return href;
}

/** The search term a store href searches, or null when it is a product page (not a search). */
export function storeSearchTerm(href: string): string | null {
  const raw = rawStoreHref(href);
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  const store = storeOf(raw);
  if (store === "amazon") return u.pathname === "/s" || u.pathname === "/s/" ? (u.searchParams.get("k") ?? "") : null;
  if (store === "homedepot") {
    const m = u.pathname.match(/^\/s\/(.+)$/);
    return m ? decodeURIComponent(m[1]).replace(/\+/g, " ") : null;
  }
  if (store === "lowes") return u.pathname.startsWith("/search") ? (u.searchParams.get("searchTerm") ?? "") : null;
  if (store === "walmart") return u.pathname.startsWith("/search") ? (u.searchParams.get("q") ?? "") : null;
  if (store === "rockler" || store === "woodcraft") return u.searchParams.get("q") ?? u.searchParams.get("query") ?? null;
  return null;
}

const SEARCH: Partial<Record<Store, (q: string) => string>> = {
  amazon: (q) => amazonSearchUrl(q, ""),
  homedepot: homeDepotSearchUrl,
  lowes: lowesSearchUrl,
  walmart: walmartSearchUrl,
};

/** One offer's href re-pointed at the Buy name when it is a store search; product pages stay. */
function alignOffer(o: ShopOffer, q: string): ShopOffer {
  const term = storeSearchTerm(o.href);
  if (term == null || term === q) return o;
  const make = SEARCH[storeOf(rawStoreHref(o.href))];
  return make ? { ...o, href: outboundHref(make(q)) } : o;
}

export function alignStoreTerms(line: BomLine): BomLine {
  const q = buyQuery(line.name);
  if (!q) return line;
  return { ...line, searchQuery: q, offers: line.offers?.map((o) => alignOffer(o, q)) };
}

/** Every Buy row's store searches say the row's name (the last pass on a plan). */
export function storeTermsFromBuy(plan: BuildPlan): BuildPlan {
  return { ...plan, bom: plan.bom.map(alignStoreTerms) };
}

/** C12 drift on one plan: rows whose searchQuery or any store search differs from the Buy name. */
export function storeTermDrift(plan: Pick<BuildPlan, "bom">): string[] {
  const out: string[] = [];
  for (const b of plan.bom) {
    const q = buyQuery(b.name);
    if (b.searchQuery != null && b.searchQuery !== q) out.push(`"${b.name}" searchQuery "${b.searchQuery}"`);
    for (const o of b.offers ?? []) {
      const term = storeSearchTerm(o.href);
      if (term != null && term !== q) out.push(`"${b.name}" ${o.label} searches "${term}"`);
    }
  }
  return out;
}

/** C15/C16: one checked store listing (checkedStock.ts) as a Buy row's offer, its href through outboundHref like every Buy link. */
const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * A checked sheet whose title already names this species and plywood, at this catalog thickness.
 * Nothing is invented: no match means the generic sheet stays, and the Buy note says so.
 */
function speciesPlywoodTitle(title: string, species: NamedLumberSpecies): boolean {
  if (!/\bplywood\b/i.test(title)) return false;
  const words = [species.id, species.display, ...species.aliases]
    .map((a) => a.toLowerCase().trim())
    .filter((a) => a && !/\d/.test(a) && !/\b(?:board|lumber)\b/.test(a));
  const uniq = [...new Set(words)].sort((a, b) => b.length - a.length);
  if (!uniq.length) return false;
  return new RegExp(`\\b(?:${uniq.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`, "i").test(title);
}

function verifiedSpeciesPlywood(species: NamedLumberSpecies, catalogId: string): { name: string; title: string; href: string; packQty: number; packPrice: number } | null {
  const checked = EXTERIOR_PLY[catalogId];
  // Named as its checked title sells it ("BC Sanded Pine Plywood"): an indoor pine ask is not told "exterior plywood" (#629 F3).
  if (checked && speciesPlywoodTitle(checked.title, species)) return { ...checked, name: checked.name.replace("BC exterior plywood", `BC sanded ${species.display.toLowerCase()} plywood`) };
  const listed = LISTINGS.find((o) => o.catalogId === catalogId && o.packPrice > 0 && speciesPlywoodTitle(o.title, species));
  if (!listed) return null;
  return { name: listed.title, title: listed.title, href: listed.href, packQty: listed.packQty, packPrice: listed.packPrice };
}

const SPECIES_LINING = / ?Stock is .+?\(structural\)\. [A-Z][a-z]+ in the title means optional [a-z]+ lining or finish — not silent solid-[a-z]+ boards\./;

/**
 * Species plywood Buy lines. A verified species sheet at that thickness replaces the generic sheet.
 * Otherwise the generic offer stays (Sande or the plain sanded sheet) and the note says it is not the species asked for.
 * The generic offer is never retitled as birch, oak, walnut, or any species it is not.
 */
type BoundProject = {
  prompt?: string;
  typedPrompt?: string;
  notes?: string[];
  panels?: { name: string; type?: string; drawerPart?: string }[];
};

const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A 1/4" backer. A broader part word does not hang its disclosure on this sheet when a thicker sheet supplies the same word. */
function isThinSheet(line: BomLine): boolean {
  return /plywood-1-4/.test(line.catalogId ?? "") || /\b1\/4\b|¼|backer/i.test(line.name);
}

/**
 * The Buy line's name, plus the checked offer when that title is a different string.
 * A name that already ends in parentheses ("1/4" plywood 4x8 (backer)") keeps that one pair.
 */
function sheetWords(line: BomLine): string {
  const offer = (line.offers ?? []).find((o) => o.best)?.title ?? line.offers?.[0]?.title ?? "";
  if (!offer || offer === line.name) return line.name;
  if (/\([^)]*\)\s*$/.test(line.name)) return `${line.name.replace(/\s+$/, "")}, ${offer}`;
  return `${line.name} (${offer})`;
}

function partSheetSentence(role: string, sheet: string, species: string, word: string, noun = "sheet"): string {
  const are = role.endsWith("s") ? "are" : "is";
  return `The ${role} ${are} cut from ${sheet}. This plan prices that ${noun} for the ${role} instead of the ${species} ${word} you asked for.`;
}

function retitlePartSheet(note: string, role: string, label: string): string {
  const are = role.endsWith("s") ? "are" : "is";
  const re = new RegExp(`(The ${escRe(role)} ${are} cut from ).+?(?=\\. This plan prices that (?:sheet|board|lumber) for the ${escRe(role)} instead of)`);
  return note.replace(re, `$1${label}`);
}

/**
 * Plywood Buy lines that the cut list actually cuts this role from.
 * A thin backer is dropped when a thicker sheet also supplies the role,
 * so "panels" or "top" does not speak on the 1/4" back. A back that is
 * only on that backer keeps it: that is the sheet Buy prices for the back.
 */
function sheetsForRole(project: BoundProject, plan: BuildPlan, role: string): BomLine[] {
  const families = new Set<string>();
  for (const panel of project.panels ?? []) {
    if (roleMatches(role, panel)) families.add(cutListName(panel.name, panel.type));
  }
  const wanted = new Set<BomLine>();
  for (const cut of plan.cutList) {
    if (!families.has(cut.name) && !cutLabelMatchesRole(role, cut.name)) continue;
    const line = plan.bom.find((b) => b.name === cut.material && /^plywood-/.test(b.catalogId ?? ""));
    if (line) wanted.add(line);
  }
  const lines = plan.bom.filter((b) => wanted.has(b));
  const thick = lines.filter((b) => !isThinSheet(b));
  return thick.length ? thick : lines;
}

/** Doors, panels and other parts asked in a species plywood: say which sheet those parts are cut from. A shared carcass sheet is not retitled as that species. */
function disclosePartBoundSpeciesPlywood(project: BoundProject, plan: BuildPlan): BuildPlan {
  const prompt = project.typedPrompt || project.prompt || "";
  const whole = new Set(speciesOfSheetPhrase(prompt).map((s) => s.id));
  const phrases = stockPhrases(prompt).filter(
    (p) => p.species && (p.sheet === "plywood" || p.sheet === "ply") && !speciesPlywoodLiningAsk(prompt, p) && !whole.has(p.species.id),
  );
  if (!phrases.length) return plan;
  let notes = [...(project.notes ?? [])];
  const extra = new Map<BomLine, string[]>();
  for (const phrase of phrases) {
    const lines = sheetsForRole(project, plan, phrase.role);
    const sp = phrase.species!.display.toLowerCase();
    const word = phrase.sheet === "ply" ? "plywood" : (phrase.sheet ?? "plywood");
    if (!lines.length) {
      // No part in this build is that role ("end panels" on a desk, "shelves" in a wardrobe): say the species is not bought, never drop it silently.
      if (!(project.panels ?? []).some((panel) => roleMatches(phrase.role, panel))) {
        const none = `${phrase.role.endsWith("s") ? "There are" : "There is"} no ${phrase.role} in this plan, so the ${sp} ${word} you asked for the ${phrase.role} is not bought.`;
        if (!notes.includes(none)) notes.push(none);
        // The PDF prints Buy notes, not project notes: the main plywood sheet line carries the same sentence.
        const main = plan.bom.filter((b) => /^plywood-/.test(b.catalogId ?? "") && !isThinSheet(b)).sort((a, b) => (b.estimatedCost ?? 0) - (a.estimatedCost ?? 0))[0];
        if (main && !(main.notes ?? "").includes(none)) {
          const list = extra.get(main) ?? [];
          if (!list.includes(none)) list.push(none);
          extra.set(main, list);
        }
      }
      continue;
    }
    const label = lines.map((l) => l.name).join(" and ");
    const noun = lines.every((l) => pricedStockNoun(l.name, l.catalogId) === pricedStockNoun(lines[0].name, lines[0].catalogId))
      ? pricedStockNoun(lines[0].name, lines[0].catalogId)
      : "sheet";
    notes = notes.map((n) => retitlePartSheet(n, phrase.role, label));
    const said = partSheetSentence(phrase.role, label, sp, word, noun);
    if (!notes.some((n) => n.includes(said))) notes.push(said);
    for (const line of lines) {
      const buy = partSheetSentence(phrase.role, sheetWords(line), sp, word, pricedStockNoun(line.name, line.catalogId));
      if ((line.notes ?? "").includes(buy)) continue;
      const list = extra.get(line) ?? [];
      if (!list.includes(buy)) list.push(buy);
      extra.set(line, list);
    }
  }
  const prev = project.notes ?? [];
  if (notes.length !== prev.length || notes.some((n, i) => n !== prev[i])) project.notes = notes;
  if (!extra.size) return plan;
  let changed = false;
  const bom = plan.bom.map((line) => {
    const add = extra.get(line);
    if (!add?.length) return line;
    changed = true;
    return { ...line, notes: `${line.notes ?? ""} ${add.join(" ")}`.trim() };
  });
  return changed ? { ...plan, bom } : plan;
}

export function honestSpeciesPlywoodBuy(project: BoundProject, plan: BuildPlan): BuildPlan {
  const prompt = project.typedPrompt || project.prompt || "";
  // The species typed against the sheet word, not the first species anywhere in the prompt.
  const asked = speciesOfSheetPhrase(prompt);
  if (!asked.length) return disclosePartBoundSpeciesPlywood(project, plan);
  const species = asked[0];
  const several = asked.length > 1;
  let cutList = plan.cutList;
  let instructions = plan.instructions;
  let changedCost = 0;
  let touched = false;
  // The lines the engine already marked with the species-lining note. A build that never wrote it (a 2×4 project panel, a wardrobe)
  // still buys its main sheet, so the heaviest structural sheet line stands in.
  const marked = plan.bom.some((l) => !!l.notes && SPECIES_LINING.test(l.notes));
  // A build whose only sheet is the 1/4" one (a 1/4" pine box) buys that sheet as its species sheet, never a silent generic backer (#629 F4).
  const plySheets = plan.bom.filter((l) => /^plywood-/.test(l.catalogId ?? ""));
  const structural = plySheets.filter((l) => !/backer|thin/i.test(`${l.name} ${l.notes ?? ""}`));
  const stand = marked ? null : (structural.length ? structural : plySheets).sort((a, b) => (b.estimatedCost ?? 0) - (a.estimatedCost ?? 0))[0] ?? null;
  const bom = plan.bom.map((line) => {
    if (line !== stand && !(line.notes && SPECIES_LINING.test(line.notes))) return line;
    const sku = !several && line.catalogId ? verifiedSpeciesPlywood(species, line.catalogId) : null;
    const offerTitle = (line.offers ?? []).find((o) => o.best)?.title ?? line.offers?.[0]?.title ?? "";
    const already = !several && speciesPlywoodTitle(offerTitle, species);
    const notes = (line.notes ?? "").replace(SPECIES_LINING, "").replace(/ {2,}/g, " ").trim();
    if (sku && !already) {
      touched = true;
      const qty = Math.max(1, line.quantity);
      const priced = checkedOffer(sku, qty);
      changedCost += priced.lineTotal - (line.estimatedCost ?? 0);
      const oldName = line.name;
      if (oldName && oldName !== sku.name) {
        // The cut steps call the 1/4" sheet '1/4" plywood (backer)' (steps.ts cutStockGroups): that is this sheet too.
        const olds = [oldName, ...(line === stand && /backer/.test(oldName) ? ['1/4" plywood (backer)'] : [])];
        const swap = (t?: string) => (t ? olds.reduce((s, o) => s.split(o).join(sku.name), t) : t);
        instructions = instructions.map((s) => ({ ...s, title: swap(s.title) ?? s.title, description: swap(s.description) ?? s.description, tips: swap(s.tips) }));
        cutList = cutList.map((c) => (c.material === oldName ? { ...c, material: sku.name } : c));
      }
      return { ...line, name: sku.name, estimatedCost: priced.lineTotal, offers: priced.offers, searchQuery: sku.name, notes, asin: undefined };
    }
    if (already) {
      touched = true;
      return notes === line.notes ? line : { ...line, notes };
    }
    touched = true;
    const pricedAs = offerTitle || line.name;
    const askedWords = asked.map((a) => a.display.toLowerCase()).join(" and ");
    // The outdoor Plytanium sheet is pine plywood, not "generic" (#629 F5).
    const pricedSpecies = NAMED_LUMBER_SPECIES.find((s) => !asked.some((a) => a.id === s.id) && speciesPlywoodTitle(pricedAs, s));
    const said = `This plan prices ${pricedSpecies ? pricedSpecies.display.toLowerCase() : "generic"} plywood (${pricedAs}) instead of the ${askedWords} plywood you asked for.`;
    return { ...line, notes: `${notes} ${said}`.trim() };
  });
  const next = !touched
    ? plan
    : {
        ...plan,
        bom,
        cutList,
        instructions,
        totals: { ...plan.totals, estCostUsd: Math.round((plan.totals.estCostUsd + changedCost) * 100) / 100 },
      };
  return disclosePartBoundSpeciesPlywood(project, next);
}

/** One Home Depot offer for `count` items from a checked listing (packs rounded up), and its line total. */
export function checkedOffer(c: { title: string; href: string; packQty: number; packPrice: number }, count: number): { offers: ShopOffer[]; lineTotal: number; packs: number } {
  const packs = Math.max(1, Math.ceil(count / c.packQty));
  const lineTotal = r2(packs * c.packPrice);
  return {
    packs,
    lineTotal,
    offers: [{ retailer: "homedepot", label: "Home Depot", title: c.title, href: outboundHref(c.href), packQty: c.packQty, packPrice: c.packPrice, unitPrice: r2(c.packPrice / c.packQty), packsNeeded: packs, lineTotal, best: true, checkedAt: "2026-10-16" }],
  };
}

