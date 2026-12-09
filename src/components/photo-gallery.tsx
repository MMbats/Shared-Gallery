"use client";

import type { GalleryItem } from "@/lib/gallery-types";
import { resolveMediaUrl } from "@/lib/media-url";

interface PhotoGalleryProps {
  items?: GalleryItem[];
  photos?: GalleryItem[];
  loading?: boolean;
  onSelect?: (item: GalleryItem) => void;
  onSelectPhoto?: (item: GalleryItem) => void;
}

function isVideoItem(item: GalleryItem): boolean {
  if (item.media_type === "video") return true;
  return /\.(mp4|mov|webm|m4v)(\?|#|$)/i.test(item.file_path);
}

export function PhotoGallery({
  items,
  photos,
  loading = false,
  onSelect,
  onSelectPhoto,
}: PhotoGalleryProps) {
  const galleryItems = items ?? photos ?? [];
  const handleSelect = onSelect ?? onSelectPhoto ?? (() => {});

  if (loading && galleryItems.length === 0) {
    return (
      <p className="text-center text-sm py-8">Loading shared memories...</p>
    );
  }

  if (galleryItems.length === 0) {
    return (
      <p className="text-center text-sm py-8">
        No moments shared yet. Share the first photo or video!
      </p>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
      {galleryItems.map((item) => {
        const video = isVideoItem(item);
        const mediaUrl = resolveMediaUrl(item.file_path);

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => handleSelect(item)}
            className="group relative aspect-square w-full overflow-hidden rounded-lg text-left focus:outline-none"
          >
            {video ? (
              <video
                src={mediaUrl}
                muted
                playsInline
                preload="metadata"
                className="h-full w-full object-cover"
              />
            ) : (
              <img
                src={mediaUrl}
                alt={item.note || item.guest_name || "Shared gallery memory"}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
              />
            )}

            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent p-2 text-white">
              <div className="flex items-center justify-between gap-1 text-xs">
                <span className="truncate font-medium">
                  {item.guest_name || "Guest"}
                </span>
                {video && (
                  <span className="shrink-0 rounded bg-black/60 px-1.5 py-0.5 text-[10px]">
                    VIDEO
                  </span>
                )}
              </div>
              {item.note && (
                <p className="line-clamp-1 text-[11px] text-white/90">
                  {item.note}
                </p>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}

export default PhotoGallery;
