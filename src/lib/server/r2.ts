import "server-only";

import { S3Client } from "@aws-sdk/client-s3";
import { extname } from "node:path";

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 150 * 1024 * 1024;

export const IMAGE_MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".heic": "image/heic",
};

export const VIDEO_MIME_BY_EXT: Record<string, string> = {
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
  ".webm": "video/webm",
  ".m4v": "video/x-m4v",
};

export function resolveMediaType(fileName: string): {
  mediaType: "image" | "video";
  contentType: string;
} | null {
  const ext = extname(fileName).toLowerCase();

  if (IMAGE_MIME_BY_EXT[ext]) {
    return { mediaType: "image", contentType: IMAGE_MIME_BY_EXT[ext] };
  }

  if (VIDEO_MIME_BY_EXT[ext]) {
    return { mediaType: "video", contentType: VIDEO_MIME_BY_EXT[ext] };
  }

  return null;
}

export function getR2Config() {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucketName = process.env.R2_BUCKET_NAME;
  const publicUrlBase = process.env.R2_PUBLIC_URL;

  if (
    !accountId ||
    !accessKeyId ||
    !secretAccessKey ||
    !bucketName ||
    !publicUrlBase
  ) {
    throw new Error(
      "Cloudflare R2 environment variables are incomplete. Check R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, and R2_PUBLIC_URL."
    );
  }

  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucketName,
    publicUrlBase: publicUrlBase.replace(/\/+$/, ""),
  };
}

export function createR2Client() {
  const { accountId, accessKeyId, secretAccessKey } = getR2Config();

  return new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  });
}

export function buildR2PublicUrl(objectKey: string) {
  const { publicUrlBase } = getR2Config();
  const cleanBase = publicUrlBase.split("](")[0].replace(/\/+$/, "");
  const cleanKey = objectKey.replace(/^\/+/, "");
  return `${cleanBase}/${cleanKey}`;
}
