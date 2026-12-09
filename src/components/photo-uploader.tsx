"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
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
  const [guestName, setGuestName] = useState("");
  const [note, setNote] = useState("");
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

  async function triggerDriveBackup(filePath: string, fileName: string) {
    try {
      await fetch("/api/google-drive/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filePath, fileName }),
      });
    } catch {
      // Backup runs best-effort without blocking guest uploads
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (files.length === 0) {
      setErrorMessage("Please choose at least one photo or video.");
      return;
    }

    setUploading(true);
    setErrorMessage(null);
    setStatusMessage(null);

    const cleanName = guestName.trim() || null;
    const cleanNote = note.trim();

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
            presignData.error || `Failed to prepare upload for ${file.name}.`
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
          throw new Error(`Storage upload failed for ${file.name}.`);
        }

        const mediaType: MediaType =
          presignData.mediaType ||
          (file.type.startsWith("video/") ? "video" : "image");

        const { data: insertedRow, error: dbError } = await supabase
          .from("photos")
          .insert({
            file_path: presignData.publicUrl,
            guest_name: cleanName,
            note: cleanNote,
            media_type: mediaType,
          })
          .select("*")
          .single();

        if (dbError) {
          throw new Error(dbError.message);
        }

        const createdItem: GalleryItem = insertedRow ?? {
          id: crypto.randomUUID(),
          file_path: presignData.publicUrl,
          guest_name: cleanName,
          created_at: new Date().toISOString(),
          note: cleanNote,
          media_type: mediaType,
        };

        onPhotoUploaded?.(createdItem);

        void triggerDriveBackup(
          presignData.objectKey || presignData.publicUrl,
          file.name
        );
      }

      setFiles([]);
      setNote("");
      setStatusMessage("Uploaded to the shared gallery!");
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
    <form onSubmit={handleSubmit} className="space-y-3">
      <div>
        <label className="block text-sm font-medium mb-1">
          Photos &amp; Videos
        </label>
        <input
          type="file"
          multiple
          accept={ACCEPTED_EXTENSIONS}
          onChange={handleFileChange}
          disabled={uploading}
          className="block w-full text-sm"
        />
      </div>

      <div>
        <label className="block text-sm font-medium mb-1">Your Name</label>
        <input
          type="text"
          value={guestName}
          onChange={(e) => setGuestName(e.target.value)}
          placeholder="Optional"
          disabled={uploading}
          className="w-full rounded border px-3 py-2 text-sm"
        />
      </div>

      <div>
        <label className="block text-sm font-medium mb-1">Memory Note</label>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Add a caption or wish..."
          disabled={uploading}
          className="w-full rounded border px-3 py-2 text-sm"
        />
      </div>

      <button
        type="submit"
        disabled={uploading || files.length === 0}
        className="rounded px-4 py-2 text-sm font-medium disabled:opacity-50"
      >
        {uploading
          ? "Uploading..."
          : files.length > 0
          ? `Share ${files.length} ${files.length === 1 ? "Item" : "Items"}`
          : "Share to Gallery"}
      </button>

      {statusMessage && <p className="text-sm">{statusMessage}</p>}
      {errorMessage && <p className="text-sm text-red-600">{errorMessage}</p>}
    </form>
  );
}

export default PhotoUploader;
