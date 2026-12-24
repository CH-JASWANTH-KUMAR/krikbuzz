import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Krikbuzz Live",
    short_name: "Krikbuzz",
    description:
      "Live cricket scores, match scorecards, fixtures, commentary, predictions and fan discussions.",
    start_url: "/",
    display: "standalone",
    background_color: "#080909",
    theme_color: "#080909",
    icons: [
      {
        src: "/favicon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
