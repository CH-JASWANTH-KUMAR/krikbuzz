"use client";

import * as React from "react";
import Image from "next/image";
import { AppIcon, CricketIcon } from "@/components/icons";

interface CuratedVideo {
  id: string;
  title: string;
  source: string;
  category: string;
  publishedDate: string;
  poster: string;
  posterAlt: string;
}

/**
 * Curated official ICC YouTube clips fetched from the verified @ICC RSS feed.
 * Click-to-play embeds use youtube-nocookie.com with no autoplay until user interaction.
 */
const CURATED_VIDEOS: CuratedVideo[] = [
  {
    id: "JBMQBccxdEk",
    title: "Ryan Rickelton on Marques Ackerman's quality",
    source: "ICC (Official)",
    category: "Player Interviews",
    publishedDate: "24 Dec 2026",
    poster: "/media/videos/JBMQBccxdEk.webp",
    posterAlt: "Official ICC video thumbnail for Ryan Rickelton on Marques Ackerman",
  },
  {
    id: "LFl7_33Lc6o",
    title: "Wicket-keeping brilliance from Hamza Tariq",
    source: "ICC (Official)",
    category: "Match Highlights",
    publishedDate: "21 Dec 2026",
    poster: "/media/videos/LFl7_33Lc6o.webp",
    posterAlt: "Official ICC video thumbnail for Hamza Tariq wicket-keeping",
  },
  {
    id: "r6yC8a7CwIM",
    title: "Andrew McDonald updates on Australia squad fitness",
    source: "ICC (Official)",
    category: "Cricket Analysis",
    publishedDate: "22 Dec 2026",
    poster: "/media/videos/r6yC8a7CwIM.webp",
    posterAlt: "Official ICC video thumbnail for Andrew McDonald Australia injury update",
  },
];

export function FromTheBoundary() {
  const [activeVideoId, setActiveVideoId] = React.useState<string | null>(null);

  return (
    <section aria-labelledby="boundary-heading" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2
            id="boundary-heading"
            className="font-score text-2xl font-bold tracking-wide text-foreground"
          >
            From the Boundary
          </h2>
          <p className="mt-1 text-sm text-secondary-foreground">
            Selected official cricket clips, interviews and match stories.
          </p>
        </div>
        <a
          href="https://www.youtube.com/@ICC"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          More on ICC YouTube
          <AppIcon name="external" size={13} />
        </a>
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        {CURATED_VIDEOS.map((video) => {
          const isPlaying = activeVideoId === video.id;
          const watchUrl = `https://www.youtube.com/watch?v=${video.id}`;
          return (
            <article
              key={video.id}
              className="flex flex-col overflow-hidden rounded-lg border border-border bg-card"
            >
              <div className="relative aspect-video w-full overflow-hidden bg-surface-secondary">
                {isPlaying ? (
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0`}
                    title={video.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="absolute inset-0 size-full border-0"
                    loading="lazy"
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveVideoId(video.id)}
                    aria-label={`Play video: ${video.title}`}
                    className="group relative block size-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <Image
                      src={video.poster}
                      alt={video.posterAlt}
                      fill
                      sizes="(min-width: 768px) 33vw, 100vw"
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                      loading="lazy"
                    />
                    <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-black/10" />
                    <span className="absolute inset-0 flex items-center justify-center">
                      <span className="inline-flex size-12 items-center justify-center rounded-full border border-white/40 bg-black/75 text-white transition-transform duration-200 group-hover:scale-105">
                        <AppIcon name="play" size={18} className="ml-0.5" />
                      </span>
                    </span>
                    <span className="absolute bottom-2.5 left-3 rounded-sm bg-black/75 px-2 py-0.5 text-[11px] font-medium text-white">
                      {video.category}
                    </span>
                  </button>
                )}
              </div>

              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <h3 className="text-sm font-semibold leading-snug text-foreground">
                    {video.title}
                  </h3>
                  <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                    <CricketIcon name="trophy" size={12} />
                    <span>{video.source}</span>
                    <span>·</span>
                    <span>{video.publishedDate}</span>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
                  <button
                    type="button"
                    onClick={() => setActiveVideoId(isPlaying ? null : video.id)}
                    className="text-xs font-semibold text-foreground transition-opacity hover:opacity-80"
                  >
                    {isPlaying ? "Close player" : "Watch clip"}
                  </button>
                  <a
                    href={watchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
                  >
                    YouTube
                    <AppIcon name="external" size={11} />
                  </a>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
