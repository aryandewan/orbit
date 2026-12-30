import {
  Barlow_Condensed,
  Bodoni_Moda,
  Libre_Barcode_39,
  Pixelify_Sans,
  Reenie_Beanie,
  Space_Mono,
  Special_Gothic_Condensed_One,
  Titan_One,
  Young_Serif,
} from "next/font/google";

// Served from Orbit's own domain. Nothing is preloaded: a browser fetches a
// font only when the look on screen uses it.
const gothic = Special_Gothic_Condensed_One({ weight: "400", adjustFontFallback: false, subsets: ["latin"], variable: "--ff-gothic", preload: false });
const serif = Young_Serif({ weight: "400", subsets: ["latin"], variable: "--ff-serif", preload: false });
const beanie = Reenie_Beanie({ weight: "400", subsets: ["latin"], variable: "--ff-beanie", preload: false });
const titan = Titan_One({ weight: "400", subsets: ["latin"], variable: "--ff-titan", preload: false });
const mono = Space_Mono({ weight: ["400", "700"], subsets: ["latin"], variable: "--ff-mono", preload: false });
const barcode = Libre_Barcode_39({ weight: "400", subsets: ["latin"], variable: "--ff-barcode", preload: false });
const pixel = Pixelify_Sans({ subsets: ["latin"], variable: "--ff-pixel", preload: false });
const condensed = Barlow_Condensed({ weight: ["500", "600"], subsets: ["latin"], variable: "--ff-condensed", preload: false });
const bodoni = Bodoni_Moda({ subsets: ["latin"], variable: "--ff-bodoni", preload: false });

export const lookFonts = [gothic, serif, beanie, titan, mono, barcode, pixel, condensed, bodoni]
  .map((font) => font.variable)
  .join(" ");
