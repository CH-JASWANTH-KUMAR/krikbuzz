"use client";

import * as React from "react";
import { Check, Copy, Download, Share2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { BallRecord } from "@/lib/mocks/types";

function escapeXml(str: string): string {
  return str
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function buildMomentSvg(matchTitle: string, ball: BallRecord): string {
  const overLabel = ball.overLabel;
  const headline = ball.isWicket
    ? "WICKET!"
    : ball.runs === 6
      ? "SIX!"
      : ball.runs === 4
        ? "FOUR!"
        : `${ball.runs} RUN${ball.runs === 1 ? "" : "S"}`;
  const detail = `${ball.batter} vs ${ball.bowler} (${overLabel} ov)`;
  const accent = ball.isWicket ? "#C96F6B" : "#F4F4F1";

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 420" fill="none">
  <rect width="800" height="420" fill="#080909"/>
  <rect x="24" y="24" width="752" height="372" rx="16" fill="#111313" stroke="#303434" stroke-width="2"/>
  <text x="56" y="76" fill="#B6BAB6" font-family="ui-sans-serif, system-ui, sans-serif" font-size="16" font-weight="700" letter-spacing="3">KRIKBUZZ LIVE</text>
  <text x="56" y="108" fill="#858A86" font-family="ui-sans-serif, system-ui, sans-serif" font-size="18">${escapeXml(matchTitle)}</text>
  <text x="56" y="220" fill="${accent}" font-family="ui-sans-serif, system-ui, sans-serif" font-size="76" font-weight="800">${escapeXml(headline)}</text>
  <text x="56" y="274" fill="#F4F4F1" font-family="ui-sans-serif, system-ui, sans-serif" font-size="24" font-weight="600">${escapeXml(detail)}</text>
  <text x="56" y="320" fill="#B6BAB6" font-family="ui-sans-serif, system-ui, sans-serif" font-size="17">${escapeXml((ball.commentary ?? "").slice(0, 82))}</text>
  <line x1="56" y1="348" x2="744" y2="348" stroke="#303434" stroke-width="1"/>
  <text x="56" y="376" fill="#858A86" font-family="ui-monospace, monospace" font-size="13">SEQ #${ball.seq} | INN ${ball.innings}</text>
</svg>`;
}

export function ShareMomentDialog({
  matchId,
  matchTitle,
  ball,
  onClose,
}: {
  matchId: string;
  matchTitle: string;
  ball: BallRecord;
  onClose: () => void;
}) {
  const [copied, setCopied] = React.useState(false);
  const origin = typeof window !== "undefined" ? window.location.origin : "https://krikbuzz.live";
  const shareUrl = `${origin}/matches/${encodeURIComponent(matchId)}?seq=${ball.seq}`;
  const shareText = `${matchTitle}: ${ball.isWicket ? "WICKET" : `${ball.runs} runs`} (${ball.batter} vs ${ball.bowler}, over ${ball.overLabel})`;
  const svgMarkup = buildMomentSvg(matchTitle, ball);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable.
    }
  };

  const handleDownload = () => {
    const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `krikbuzz-${matchId}-seq-${ball.seq}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: "Krikbuzz Moment", text: shareText, url: shareUrl });
      } catch {
        // User cancelled share dialog.
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share cricket moment"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-lg rounded-lg border border-border bg-card p-5 shadow-xl">
        <div className="flex items-center justify-between gap-2 pb-3">
          <h2 className="font-score text-xl font-bold tracking-wide text-foreground">
            Share a Moment
          </h2>
          <Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label="Close share dialog">
            <X className="size-4" aria-hidden="true" />
          </Button>
        </div>

        <div
          className="overflow-hidden rounded-md border border-border"
          dangerouslySetInnerHTML={{ __html: svgMarkup }}
        />

        <div className="mt-4 flex flex-wrap gap-2">
          <Button type="button" size="sm" onClick={() => void handleCopy()}>
            {copied ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
            {copied ? "Link copied" : "Copy link"}
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={handleDownload}>
            <Download className="size-3.5" aria-hidden="true" />
            Download card
          </Button>
          {typeof navigator !== "undefined" && "share" in navigator && (
            <Button type="button" size="sm" variant="outline" onClick={() => void handleNativeShare()}>
              <Share2 className="size-3.5" aria-hidden="true" />
              Share
            </Button>
          )}
          <a
            href={`https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl}`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center rounded-md border border-border bg-surface-secondary px-3 text-xs font-medium text-foreground hover:bg-surface-hover"
          >
            WhatsApp
          </a>
          <a
            href={`https://x.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 items-center rounded-md border border-border bg-surface-secondary px-3 text-xs font-medium text-foreground hover:bg-surface-hover"
          >
            Post on X
          </a>
        </div>
      </div>
    </div>
  );
}
