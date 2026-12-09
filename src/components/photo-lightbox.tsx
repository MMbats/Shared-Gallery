"use client";

import { useEffect } from "react";
import type { GalleryItem } from "@/lib/gallery-types";
import { resolveMediaUrl } from "@/lib/media-url";

type Props = {
  photo: GalleryItem | null;
  onClose: () => void;
  onDownload: () => void;
};

function isVideoItem(item: GalleryItem): boolean {
  if (item.media_type === "video") return true;
  return /\.(mp4|mov|webm|m4v)(\?|#|$)/i.test(item.file_path);
}

export default function PhotoLightbox({
  photo,
  onClose,
  onDownload,
}: Props) {
  useEffect(() => {
    if (!photo) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [photo, onClose]);

  if (!photo) return null;

  const video = isVideoItem(photo);
  const mediaUrl = resolveMediaUrl(photo.file_path);

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="lightbox"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#121914] text-white shadow-2xl"
      >
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-4">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">
              {photo.guest_name || "A guest"}
            </p>
            {photo.note && (
              <p className="truncate text-xs text-white/75">{photo.note}</p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={onDownload}
              aria-label="Download media"
              title="Download"
              className="secondary-button flex h-10 w-10 items-center justify-center rounded-full p-0"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              title="Close"
              className="secondary-button flex h-10 w-10 items-center justify-center rounded-full p-0 text-lg leading-none"
            >
              ×
            </button>
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center overflow-auto bg-black/60 p-4">
          {video ? (
            <video
              src={mediaUrl}
              controls
              autoPlay
              playsInline
              className="lightbox-image"
            />
          ) : (
            <img
              src={mediaUrl}
              alt={`Photograph shared by ${photo.guest_name || "a guest"}`}
              className="lightbox-image"
            />
          )}
        </div>
      </div>
    </div>
  );
}
