"use client";

import { useEffect } from "react";
import type { GalleryItem } from "@/lib/gallery-types";
import { resolveMediaUrl } from "@/lib/media-url";

interface PhotoLightboxProps {
  item?: GalleryItem | null;
  photo?: GalleryItem | null;
  onClose: () => void;
  onDownload?: (item: GalleryItem) => void;
}

function isVideoItem(item: GalleryItem): boolean {
  if (item.media_type === "video") return true;
  return /\.(mp4|mov|webm|m4v)(\?|#|$)/i.test(item.file_path);
}

export function PhotoLightbox({
  item,
  photo,
  onClose,
  onDownload,
}: PhotoLightboxProps) {
  const activeItem = item ?? photo ?? null;

  useEffect(() => {
    if (!activeItem) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeItem, onClose]);

  if (!activeItem) return null;

  const video = isVideoItem(activeItem);
  const mediaUrl = resolveMediaUrl(activeItem.file_path);

  return (
    <div
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-neutral-950 text-white"
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">
              {activeItem.guest_name || "Guest Memory"}
            </p>
            {activeItem.note && (
              <p className="truncate text-xs text-white/75">
                {activeItem.note}
              </p>
            )}
          </div>

          <div className="flex items-center gap-3">
            <a
              href={mediaUrl}
              download
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onDownload?.(activeItem)}
              className="rounded bg-white/15 px-3 py-1.5 text-xs font-medium hover:bg-white/25"
            >
              Download
            </a>
            <button
              type="button"
              onClick={onClose}
              className="rounded bg-white/15 px-3 py-1.5 text-xs font-medium hover:bg-white/25"
            >
              Close
            </button>
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center overflow-auto bg-black p-4">
          {video ? (
            <video
              src={mediaUrl}
              controls
              autoPlay
              playsInline
              className="max-h-[75vh] w-full rounded object-contain"
            />
          ) : (
            <img
              src={mediaUrl}
              alt={
                activeItem.note || activeItem.guest_name || "Shared gallery memory"
              }
              className="max-h-[75vh] w-auto max-w-full rounded object-contain"
            />
          )}
        </div>
      </div>
    </div>
  );
}

export default PhotoLightbox;
