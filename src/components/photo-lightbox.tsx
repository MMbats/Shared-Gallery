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
      if (event.key === "Escape") onClose();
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
      aria-label="Media viewer"
      onClick={onClose}
      className="lightbox"
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="lightbox-panel"
      >
        <header className="lightbox-toolbar">
          <div className="lightbox-meta">
            {photo.note && (
              <p className="lightbox-note">{photo.note}</p>
            )}
          </div>

          <div className="lightbox-actions">
            <button
              type="button"
              onClick={onDownload}
              aria-label="Download media"
              title="Download"
              className="lightbox-icon-button"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <path d="m7 10 5 5 5-5" />
                <path d="M12 15V3" />
              </svg>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close viewer"
              title="Close"
              className="lightbox-icon-button lightbox-close"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="m18 6-12 12M6 6l12 12" />
              </svg>
            </button>
          </div>
        </header>

        <div className="lightbox-stage">
          {video ? (
            <video
              src={mediaUrl}
              controls
              autoPlay
              playsInline
              className="lightbox-media"
            />
          ) : (
            <img
              src={mediaUrl}
              alt={`Photograph shared by ${photo.guest_name || "a guest"}`}
              className="lightbox-media"
            />
          )}
        </div>

        <footer className="lightbox-footer">
          <span>Onyango &amp; Wanjiku</span>
          <span>Celebrating together</span>
        </footer>
      </div>
    </div>
  );
}