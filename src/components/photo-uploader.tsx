"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { supabase } from "@/lib/supabase/client";
import type { GalleryItem, MediaType } from "@/lib/gallery-types";
import MobileCamera from "@/components/mobile-camera";

interface PhotoUploaderProps {
  onUploaded?: () => void;
  onPhotoUploaded?: (item: GalleryItem) => void;
}

const PHOTO_ACCEPT = ".jpg,.jpeg,.png,.webp,.heic,image/*";
const ALL_MEDIA_ACCEPT =
  ".jpg,.jpeg,.png,.webp,.heic,.mp4,.mov,.webm,.m4v,image/*,video/*";

export function PhotoUploader({
  onUploaded,
  onPhotoUploaded,
}: PhotoUploaderProps) {
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [menuOpen, setMenuOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files ? Array.from(event.target.files) : [];
    if (selected.length === 0) return;

    setFiles((current) => [...current, ...selected]);
    setErrorMessage(null);
    setStatusMessage(null);
    event.target.value = "";
  }

  function handleCameraCapture(capturedFile: File) {
    setFiles((current) => [...current, capturedFile]);
    setErrorMessage(null);
    setStatusMessage(null);
  }

  function handleClearFiles() {
    setFiles([]);
    setErrorMessage(null);
    setStatusMessage(null);
    if (photoInputRef.current) photoInputRef.current.value = "";
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function triggerDriveBackup(filePath: string, fileName: string) {
    try {
      await fetch("/api/google-drive/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filePath, fileName }),
      });
    } catch {
      // Best-effort backup in background
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (files.length === 0) {
      setErrorMessage("Choose Camera, Upload Photos, or Upload Files first.");
      return;
    }

    setUploading(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i];
        setStatusMessage(
          `Uploading ${i + 1} of ${files.length}: ${file.name}...`
        );

        console.log("[UPLOAD] Requesting R2 upload URL:", file.name);
        const presignRes = await fetch("/api/r2/upload-url", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileName: file.name,
            fileSize: file.size,
          }),
        });

        console.log("[UPLOAD] Upload URL response:", presignRes.status);
        const presignData = (await presignRes.json()) as {
          uploadUrl?: string;
          objectKey?: string;
          publicUrl?: string;
          mediaType?: MediaType;
          contentType?: string;
          error?: string;
        };

        if (!presignRes.ok || !presignData.uploadUrl || !presignData.publicUrl) {
          throw new Error(
            presignData.error || `Could not prepare upload for ${file.name}.`
          );
        }

        console.log("[UPLOAD] Uploading file to R2:", file.name);
        const putRes = await fetch(presignData.uploadUrl, {
          method: "PUT",
          headers: {
            "Content-Type":
              presignData.contentType || file.type || "application/octet-stream",
          },
          body: file,
        });

        console.log("[UPLOAD] R2 response:", putRes.status);
        if (!putRes.ok) {
          throw new Error(
            `Upload failed for ${file.name} (HTTP ${putRes.status}).`
          );
        }

        const mediaType: MediaType =
          presignData.mediaType ||
          (file.type.startsWith("video/") ? "video" : "image");

        console.log("[UPLOAD] Saving media record to Supabase:", file.name);
        const { data: insertedRow, error: dbError } = await supabase
          .from("photos")
          .insert({
            file_path: presignData.publicUrl,
            guest_name: null,
            note: "",
            media_type: mediaType,
          })
          .select("*")
          .single();

        if (dbError) {
          throw new Error(`Database error: ${dbError.message}`);
        }

        const createdItem: GalleryItem = insertedRow ?? {
          id: crypto.randomUUID(),
          file_path: presignData.publicUrl,
          guest_name: null,
          created_at: new Date().toISOString(),
          note: "",
          media_type: mediaType,
        };

        onPhotoUploaded?.(createdItem);

        void triggerDriveBackup(
          presignData.objectKey || presignData.publicUrl,
          file.name
        );
      }

      handleClearFiles();
      setStatusMessage("Shared! Your photos and videos are now in the gallery.");
      onUploaded?.();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Upload failed. Please try again."
      );
    } finally {
      setUploading(false);
    }
  }

  return (
    <section id="upload" className="px-5 py-10 md:px-10">
      <div className="relative mx-auto max-w-3xl overflow-hidden rounded-[2rem] border border-[#e7dfcd] bg-white/95 p-7 shadow-[0_24px_70px_rgba(38,53,41,0.10)] sm:p-10">
        <div className="text-center">
          <p className="font-display text-2xl italic leading-tight text-[var(--green)] sm:text-3xl">
            Don&apos;t let your pictures die in the camera roll.
          </p>
          <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-[var(--muted)]">
            If you captured it, we want it.
          </p>
        </div>

        <input
          ref={photoInputRef}
          type="file"
          multiple
          accept={PHOTO_ACCEPT}
          onChange={handleFileChange}
          disabled={uploading}
          className="hidden"
        />
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={ALL_MEDIA_ACCEPT}
          onChange={handleFileChange}
          disabled={uploading}
          className="hidden"
        />

        <div className="relative mt-6 flex justify-center">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            disabled={uploading}
            aria-expanded={menuOpen}
            className="primary-button px-7 py-3 text-sm shadow-md shadow-[#304936]/15"
          >
            <span>+ Add photos &amp; videos</span>
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className={`h-4 w-4 transition-transform ${menuOpen ? "rotate-180" : ""}`}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute top-full z-20 mt-3 w-60 overflow-hidden rounded-2xl border border-[#e7dfcd] bg-white py-2 text-left shadow-[0_18px_45px_rgba(38,53,41,0.16)]"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  setCameraOpen(true);
                }}
                className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-semibold text-[var(--ink)] transition hover:bg-[var(--paper)] sm:text-sm"
              >
                <span>Camera</span>
                <span className="text-[11px] text-[var(--muted)]">Photo &amp; Video</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  photoInputRef.current?.click();
                }}
                className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-semibold text-[var(--ink)] transition hover:bg-[var(--paper)] sm:text-sm"
              >
                <span>Upload Photos</span>
                <span className="text-[11px] text-[var(--muted)]">Images</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  fileInputRef.current?.click();
                }}
                className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-semibold text-[var(--ink)] transition hover:bg-[var(--paper)] sm:text-sm"
              >
                <span>Upload Files</span>
                <span className="text-[11px] text-[var(--muted)]">
                  Photos &amp; Videos
                </span>
              </button>
            </div>
          )}
        </div>

        {files.length > 0 && (
          <div className="mt-6 rounded-2xl border border-[#e7dfcd] bg-[#faf9f5] p-5 text-sm text-[var(--ink)]">
            <div className="mb-2 flex items-center justify-between font-semibold">
              <span>
                Ready to share ({files.length} {files.length === 1 ? "item" : "items"})
              </span>
              <button
                type="button"
                onClick={handleClearFiles}
                disabled={uploading}
                className="text-[var(--muted)] underline hover:text-[var(--ink)]"
              >
                Clear
              </button>
            </div>
            <ul className="max-h-28 space-y-1 overflow-y-auto text-[var(--muted)]">
              {files.map((f, idx) => (
                <li key={`${f.name}-${idx}`} className="truncate">
                  {f.name}
                </li>
              ))}
            </ul>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-3">
          <button
            type="submit"
            disabled={uploading || files.length === 0}
            className="primary-button w-full py-4 text-sm shadow-md shadow-[#304936]/15"
          >
            {uploading
              ? "Uploading..."
              : files.length > 0
              ? `Upload ${files.length} ${files.length === 1 ? "Item" : "Items"}`
              : "Upload Selected Media"}
          </button>

          {statusMessage && (
            <p className="text-center text-sm font-medium text-[var(--green)]">
              {statusMessage}
            </p>
          )}
          {errorMessage && (
            <p
              role="alert"
              className="text-center text-sm font-medium text-red-700"
            >
              {errorMessage}
            </p>
          )}
        </form>

        <p className="mt-5 text-center text-xs text-[var(--muted)]">
          Your photographs and videos will become part of the shared collection
          for everyone to enjoy.
        </p>
      </div>

      <MobileCamera
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={handleCameraCapture}
        onUsePicker={() => {
          setCameraOpen(false);
          fileInputRef.current?.click();
        }}
      />
    </section>
  );
}

export default PhotoUploader;
