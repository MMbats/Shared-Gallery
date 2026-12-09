"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { supabase } from "@/lib/supabase/client";
import type { GalleryItem, MediaType } from "@/lib/gallery-types";

interface PhotoUploaderProps {
  onUploaded?: () => void;
  onPhotoUploaded?: (item: GalleryItem) => void;
}

const ACCEPTED_EXTENSIONS =
  ".jpg,.jpeg,.png,.webp,.heic,.mp4,.mov,.webm,.m4v";

export function PhotoUploader({
  onUploaded,
  onPhotoUploaded,
}: PhotoUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files ? Array.from(event.target.files) : [];
    setFiles(selected);
    setErrorMessage(null);
    setStatusMessage(null);
  }

  function handleClearFiles() {
    setFiles([]);
    setErrorMessage(null);
    setStatusMessage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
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
      setErrorMessage("Browse and select at least one photo or video first.");
      return;
    }

    setUploading(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i];
        setStatusMessage(
          `Uploading ${i + 1} of ${files.length} (${file.name})...`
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
            `Upload to storage failed for ${file.name} (HTTP ${putRes.status}).`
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

      setFiles([]);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setStatusMessage("Done! Your photos and videos are now in the gallery.");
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
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-[#e6e3d9] bg-white p-6 shadow-sm space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-2xl text-[#29382e]">
            Add Photos &amp; Videos
          </h3>
          <p className="text-xs text-[#788277]">
            Photos up to 10 MB &bull; Videos up to 150 MB
          </p>
        </div>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="rounded-full border border-[#29382e]/20 bg-[#f8f6f0] px-4 py-2 text-xs font-semibold text-[#29382e] transition hover:bg-[#ece8dc] disabled:opacity-50"
        >
          Browse Files
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={ACCEPTED_EXTENSIONS}
        onChange={handleFileChange}
        disabled={uploading}
        className="block w-full cursor-pointer rounded-xl border border-dashed border-[#cfd5c9] bg-[#faf9f5] px-4 py-4 text-sm text-[#526653] file:mr-4 file:rounded-full file:border-0 file:bg-[#29382e] file:px-4 file:py-2 file:text-xs file:font-semibold file:text-[#f8f6f0] hover:file:bg-[#1f2b23]"
      />

      {files.length > 0 && (
        <div className="rounded-xl bg-[#f8f6f0] p-3 text-xs text-[#29382e]">
          <div className="mb-1.5 flex items-center justify-between font-semibold">
            <span>
              Selected ({files.length}):{" "}
              {(
                files.reduce((sum, f) => sum + f.size, 0) /
                (1024 * 1024)
              ).toFixed(1)}{" "}
              MB total
            </span>
            <button
              type="button"
              onClick={handleClearFiles}
              disabled={uploading}
              className="text-[#788277] underline hover:text-[#29382e]"
            >
              Clear
            </button>
          </div>
          <ul className="max-h-28 space-y-1 overflow-y-auto text-[#526653]">
            {files.map((f, idx) => (
              <li key={`${f.name}-${idx}`} className="truncate">
                {f.name} ({(f.size / (1024 * 1024)).toFixed(1)} MB)
              </li>
            ))}
          </ul>
        </div>
      )}

      <button
        type="submit"
        disabled={uploading || files.length === 0}
        className="primary-button w-full min-h-11 px-6 py-2.5 text-sm disabled:opacity-50"
      >
        {uploading
          ? "Uploading..."
          : files.length > 0
          ? `Upload ${files.length} ${files.length === 1 ? "File" : "Files"}`
          : "Upload Selected Files"}
      </button>

      {statusMessage && (
        <p className="text-sm font-medium text-[#29382e]">{statusMessage}</p>
      )}
      {errorMessage && (
        <p role="alert" className="text-sm font-medium text-red-700">
          {errorMessage}
        </p>
      )}
    </form>
  );
}

export default PhotoUploader;
