/**
 * Home page structured data (Growth's jsonld-home.json, as written): Organization, WebSite, WebApplication, free.
 * Honest by rule: no ratings, reviews or user counts (scripts/seo-head.test.ts).
 */
export const HOME_JSON_LD = [
  {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": "https://yard.wiki/#organization",
    "name": "Yard",
    "url": "https://yard.wiki",
    "logo": "https://yard.wiki/icon-192.png",
    "slogan": "Think it up. Yard works it out."
  },
  {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": "https://yard.wiki/#website",
    "name": "Yard",
    "url": "https://yard.wiki",
    "publisher": {
      "@id": "https://yard.wiki/#organization"
    }
  },
  {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "@id": "https://yard.wiki/#app",
    "name": "Yard",
    "url": "https://yard.wiki",
    "description": "Type what you want to build. Yard draws a real 3D model, then gives you the cut list, a Buy list with estimated prices, and plain step-by-step instructions. Plywood, 2×4 lumber, dowel, PVC pipe, popsicle sticks or cardboard.",
    "applicationCategory": "DesignApplication",
    "operatingSystem": "Any (runs in a web browser)",
    "browserRequirements": "Requires JavaScript and WebGL.",
    "isAccessibleForFree": true,
    "offers": {
      "@type": "Offer",
      "price": "0",
      "priceCurrency": "USD"
    },
    "featureList": [
      "3D model of the build",
      "Cut list with every part measured from the model",
      "Buy list with estimated prices",
      "Step-by-step build instructions",
      "Make it your size: change width, height and depth",
      "Printable PDF plan"
    ],
    "publisher": {
      "@id": "https://yard.wiki/#organization"
    }
  }
];
