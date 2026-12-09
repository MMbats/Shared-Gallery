import { NextResponse } from "next/server";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { extname } from "node:path";

import {
buildR2PublicUrl,
createR2Client,
getR2Config,
MAX_IMAGE_BYTES,
MAX_VIDEO_BYTES,
resolveMediaType,
} from "@/lib/server/r2";

type UploadUrlRequest = {
fileName?: unknown;
fileSize?: unknown;
};

export async function POST(request: Request) {
try {
const body = (await request.json()) as UploadUrlRequest;
const fileName =
  typeof body.fileName === "string" ? body.fileName.trim() : "";
const fileSize =
  typeof body.fileSize === "number" ? body.fileSize : Number.NaN;

if (!fileName || !Number.isFinite(fileSize) || fileSize <= 0) {
  return NextResponse.json(
    { error: "Invalid file name or file size." },
    { status: 400 }
  );
}

const resolved = resolveMediaType(fileName);
if (!resolved) {
  return NextResponse.json(
    {
      error:
        "Unsupported file type. Allowed photos: JPG, JPEG, PNG, WEBP, HEIC. Allowed videos: MP4, MOV, WEBM, M4V.",
    },
    { status: 400 }
  );
}

const maxBytes =
  resolved.mediaType === "video" ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;

if (fileSize > maxBytes) {
  const limitMb = Math.round(maxBytes / (1024 * 1024));
  return NextResponse.json(
    {
      error: `File exceeds the ${limitMb} MB limit for ${resolved.mediaType}s.`,
    },
    { status: 400 }
  );
}

const ext = extname(fileName).toLowerCase();
const folder = resolved.mediaType === "video" ? "videos" : "photos";
const objectKey = `${folder}/${crypto.randomUUID()}${ext}`;

const { bucketName } = getR2Config();
const client = createR2Client();

const command = new PutObjectCommand({
  Bucket: bucketName,
  Key: objectKey,
  ContentType: resolved.contentType,
});

const uploadUrl = await getSignedUrl(client, command, {
  expiresIn: 300,
});

return NextResponse.json({
  uploadUrl,
  objectKey,
  publicUrl: buildR2PublicUrl(objectKey),
  mediaType: resolved.mediaType,
  contentType: resolved.contentType,
});
} catch (error) {
const message =
  error instanceof Error
    ? error.message
    : "Could not create upload URL.";
console.error("R2 upload URL error:", message);
return NextResponse.json({ error: message }, { status: 500 });
}
}
