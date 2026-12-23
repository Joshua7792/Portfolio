/** The picture on a work card. */
export type CardMedia = {
  /** A real screen, a chart of the project's own numbers, or a diagram where the screens are private. Public path. */
  src: string;
  /** object-position: the part of the picture that has to survive the crop. */
  focus: string;
  /** 1 = as is. Above 1 crops in so the picture can be read at card size. */
  zoom: number;
};

const screen = (path: string, focus = "50% 0%", zoom = 1): CardMedia => ({ src: `/work/${path}`, focus, zoom });

/* Card slug to picture. A Map, so a slug such as "constructor" can never resolve to something inherited. A card that is
   not listed (schoolwork: plain C and shell repos) stays text only. */
const MEDIA = new Map<string, CardMedia>([
  ["ejha-process", screen("ejha-process/walkthrough-poster.webp", "0% 0%")],
  ["jacobs-reporting-platform", screen("jacobs-reporting-platform/cover.webp")],
  ["tulip-mes", screen("tulip-mes/card.webp")],
  ["joshua-os", screen("joshua-os/card.webp")],
  ["jev-eval-harness", screen("jevtrade/card.webp")],
  ["research-pipeline", screen("research-pipeline/card.webp")],
  ["blog-poster", screen("blog-poster/01.webp", "48% 4%", 1.45)],
  ["portfolio", screen("portfolio/cover.webp")],
  ["trading-lab", screen("jevtrade/card-lab.webp")],
  ["boketepr", screen("boketepr/card.webp")],
]);

export function cardMedia(slug: string): CardMedia | null {
  return MEDIA.get(slug) ?? null;
}
