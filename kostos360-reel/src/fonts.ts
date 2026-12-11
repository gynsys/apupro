import { loadFont as loadBarlow } from "@remotion/google-fonts/BarlowCondensed";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";

const barlow = loadBarlow("normal", {
  weights: ["700", "800", "900"],
  subsets: ["latin"],
});

const inter = loadInter("normal", {
  weights: ["400", "500", "600", "700", "800"],
  subsets: ["latin"],
});

export const DISPLAY_FONT = barlow.fontFamily;
export const BODY_FONT = inter.fontFamily;
