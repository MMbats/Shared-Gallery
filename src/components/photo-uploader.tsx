"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { supabase } from "@/lib/supabase/client";
import type { GalleryItem, MediaType } from "@/lib/gallery-types";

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
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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

  function handleClearFiles() {
    setFiles([]);
    setErrorMessage(null);
    setStatusMessage(null);
    if (cameraInputRef.current) cameraInputRef.current.value = "";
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
      setErrorMessage("Choose camera, photos, or files first.");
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

        const presignRes = await fetch("/api/r2/upload-url", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileName: file.name,
            fileSize: file.size,
          }),
        });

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

        const putRes = await fetch(presignData.uploadUrl, {
          method: "PUT",
          headers: {
            "Content-Type":
              presignData.contentType || file.type || "application/octet-stream",
          },
          body: file,
        });

        if (!putRes.ok) {
          throw new Error(
            `Upload failed for ${file.name} (HTTP ${putRes.status}).`
          );
        }

        const mediaType: MediaType =
          presignData.mediaType ||
          (file.type.startsWith("video/") ? "video" : "image");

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
      <div className="mx-auto max-w-3xl soft-card p-6 sm:p-8">
        <div className="text-center">
          <p className="font-display italic text-xl text-[var(--gold)] sm:text-2xl">
            Don&apos;t let your pictures die in the camera roll.
          </p>
          <p className="mt-2 text-sm font-semibold text-[var(--ink)]">
            If you captured it, we want it.
          </p>
          <p className="mt-2 text-xs text-[var(--muted)]">
            Photos up to 10 MB &bull; Videos up to 150 MB
          </p>
        </div>

        <input
          ref={cameraInputRef}
          type="file"
          accept={ALL_MEDIA_ACCEPT}
          capture="environment"
          onChange={handleFileChange}
          disabled={uploading}
          className="hidden"
        />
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

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            disabled={uploading}
            className="primary-button px-5 py-2.5 text-xs sm:text-sm"
          >
            Camera
          </button>
          <button
            type="button"
            onClick={() => photoInputRef.current?.click()}
            disabled={uploading}
            className="secondary-button px-5 py-2.5 text-xs sm:text-sm"
          >
            Upload Photos
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="secondary-button px-5 py-2.5 text-xs sm:text-sm"
          >
            Upload Files
          </button>
        </div>

        {files.length > 0 && (
          <div className="mt-5 rounded-2xl border border-[var(--line)] bg-[#fbfaf7] p-4 text-xs text-[var(--ink)]">
            <div className="mb-2 flex items-center justify-between font-semibold">
              <span>
                Ready to upload ({files.length}):{" "}
                {(
                  files.reduce((sum, f) => sum + f.size, 0) /
                  (1024 * 1024)
                ).toFixed(1)}{" "}
                MB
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
                  {f.name} ({(f.size / (1024 * 1024)).toFixed(1)} MB)
                </li>
              ))}
            </ul>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-3">
          <button
            type="submit"
            disabled={uploading || files.length === 0}
            className="primary-button w-full"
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
    </section>
  );
}

export default PhotoUploader;
