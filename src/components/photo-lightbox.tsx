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
              className="secondary-button min-h-9 px-3.5 py-1.5 text-xs"
            >
              Download
            </button>
            <button
              type="button"
              onClick={onClose}
              className="secondary-button min-h-9 px-3.5 py-1.5 text-xs"
            >
              Close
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
