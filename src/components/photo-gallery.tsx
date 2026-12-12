"use client";

import type { GalleryItem } from "@/lib/gallery-types";
import { resolveMediaUrl } from "@/lib/media-url";

type Props = {
  photos: GalleryItem[];
  loading: boolean;
  onSelectPhoto: (photo: GalleryItem) => void;
};

function isVideoItem(item: GalleryItem): boolean {
  if (item.media_type === "video") return true;
  return /\.(mp4|mov|webm|m4v)(\?|#|$)/i.test(item.file_path);
}

export default function PhotoGallery({
  photos,
  loading,
  onSelectPhoto,
}: Props) {
  function formatDate(value: string) {
    return new Intl.DateTimeFormat("en-KE", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(value));
  }

  return (
    <section id="gallery" className="px-5 py-20 md:px-10">
      <div className="mx-auto max-w-7xl">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="eyebrow">Captured together</p>
            <h2 className="section-heading mt-4">
              The shared gallery
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-7 text-[var(--muted)]">
              Every photograph and video adds another beautiful memory
              to Onyango and Wanjiku&apos;s celebration.
            </p>
          </div>

          <span className="rounded-full border border-[#dce3d9] bg-white px-4 py-2 text-xs font-semibold text-[#526653]">
            {photos.length} {photos.length === 1 ? "memory" : "memories"}
          </span>
        </div>

        {loading ? (
          <div className="soft-card py-24 text-center">
            <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#d9d6ca] border-t-[var(--green)]" />
            <p className="mt-5 text-sm text-[var(--muted)]">
              Gathering your memories...
            </p>
          </div>
        ) : photos.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#d7ddcf] bg-white px-6 py-24 text-center">
            <div className="text-5xl text-[#d9c394]" aria-hidden="true">✦</div>
            <h3 className="font-display mt-5 text-3xl">
              The memories start here
            </h3>
            <p className="mt-3 text-sm text-[var(--muted)]">
              Be the first to share a photograph or video with everyone.
            </p>
            <a href="#upload" className="primary-button mt-7">
              Share the first memory
            </a>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {photos.map((photo) => {
              const video = isVideoItem(photo);
              const mediaUrl = resolveMediaUrl(photo.file_path);

              return (
                <article
                  key={photo.id}
                  className="gallery-card soft-card group overflow-hidden transition hover:-translate-y-1 hover:shadow-xl"
                >
                  <button
                    type="button"
                    onClick={() => onSelectPhoto(photo)}
                    className="relative block aspect-[4/5] w-full overflow-hidden bg-[var(--paper-deep)] text-left"
                    aria-label={`View memory shared by ${photo.guest_name || "a guest"}`}
                  >
                    {video ? (
                      <>
                        <video
                          src={mediaUrl}
                          muted
                          playsInline
                          preload="auto"
                          onLoadedMetadata={(event) => {
                            const videoElement = event.currentTarget;
                            if (videoElement.duration > 0) {
                              videoElement.currentTime = Math.min(
                                0.5,
                                videoElement.duration / 2
                              );
                            }
                          }}
                          onSeeked={(event) => {
                            event.currentTarget.pause();
                          }}
                          className="gallery-image pointer-events-none"
                        />
                        <span className="absolute inset-0 flex items-center justify-center bg-black/10">
                          <span className="flex h-16 w-16 items-center justify-center rounded-full border border-white/70 bg-black/55 text-white shadow-xl">
                            <svg
                              viewBox="0 0 24 24"
                              className="ml-1 h-7 w-7"
                              fill="currentColor"
                              aria-hidden="true"
                            >
                              <path d="M7 4.5v15l12-7.5z" />
                            </svg>
                          </span>
                        </span>
                      </>
                    ) : (
                      <img
                        src={mediaUrl}
                        alt={`Photograph shared by ${photo.guest_name || "a guest"}`}
                        loading="lazy"
                        className="gallery-image"
                      />
                    )}
                    {video && (
                      <span className="absolute right-3 top-3 rounded-full bg-black/70 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-white">
                        Video
                      </span>
                    )}
                  </button>

                  <div className="p-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="min-w-0 truncate text-sm font-semibold text-[var(--green)]">
                        {photo.guest_name || "A guest"}
                      </p>
                      <span className="shrink-0 text-[11px] text-[#92988d]">
                        {formatDate(photo.created_at)}
                      </span>
                    </div>

                    {photo.note && (
                      <p className="mt-3 line-clamp-3 text-sm leading-6 text-[var(--muted)]">
                        &ldquo;{photo.note}&rdquo;
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={() => onSelectPhoto(photo)}
                      className="mt-4 text-xs font-semibold text-[#9a8058] transition hover:text-[var(--green)]"
                    >
                      {video ? "Watch video" : "View photograph"}
<svg
  aria-hidden="true"
  viewBox="0 0 24 24"
  className="ml-2 inline-block h-3.5 w-3.5"
  fill="none"
  stroke="currentColor"
  strokeWidth="1.8"
  strokeLinecap="round"
  strokeLinejoin="round"
>
  <path d="M7 17 17 7M7 7h10v10" />
</svg>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {photos.length > 0 && (
          <p className="mt-8 text-center text-xs text-[#92988d]">
            Showing the latest {photos.length} shared memories.
          </p>
        )}
      </div>
    </section>
  );
}
