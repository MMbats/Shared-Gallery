
import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import {
  createGoogleOAuthClient,
  encryptRefreshToken,
} from "@/lib/server/google-drive";
import { createSupabaseAdmin } from "@/lib/server/supabase-admin";
import { google } from "googleapis";


function setupRedirect(request: Request, status: string) {
  const url = new URL("/drive-setup", request.url);
  url.searchParams.set("status", status);

  const response = NextResponse.redirect(url);
  response.cookies.set("google_drive_oauth_state", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/google-drive",
    maxAge: 0,
  });

  return response;
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const code = url.searchParams.get("code");
    const returnedState = url.searchParams.get("state");
    const googleError = url.searchParams.get("error");

    if (googleError) {
      return setupRedirect(request, "google-denied");
    }

    const cookieHeader = request.headers.get("cookie") ?? "";
    const stateCookie = cookieHeader
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith("google_drive_oauth_state="))
      ?.slice("google_drive_oauth_state=".length);

    if (
      !code ||
      !returnedState ||
      !stateCookie ||
      returnedState !== decodeURIComponent(stateCookie)
    ) {
      return setupRedirect(request, "invalid-state");
    }

    const oauth = createGoogleOAuthClient();
    const { tokens } = await oauth.getToken(code);

    if (!tokens.refresh_token) {
      console.error("Google OAuth did not return a refresh token.");
      return setupRedirect(request, "missing-refresh-token");
    }

    oauth.setCredentials(tokens);

    const drive = google.drive({
      version: "v3",
      auth: oauth,
    });

    const folder = await drive.files.create({
      requestBody: {
        name: "Shared Gallery Backups",
        mimeType: "application/vnd.google-apps.folder",
      },
      fields: "id",
    });

    const folderId = folder.data.id;

    if (!folderId) {
      throw new Error("Google Drive did not return a backup folder ID.");
    }

    const supabase = createSupabaseAdmin();

    const { error } = await supabase
      .from("google_drive_connections")
      .upsert(
        {
          id: 1,
          encrypted_refresh_token: encryptRefreshToken(tokens.refresh_token),
          drive_folder_id: folderId,
          connected_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      );

    if (error) {
      console.error("Could not save Google Drive connection:", error);
      throw new Error("Could not save the Google Drive connection.");
    }

    return setupRedirect(request, "connected");
  } catch (error) {
    unstable_rethrow(error);
    console.error("Google Drive callback error:", error);
    return setupRedirect(request, "connection-failed");
  }
}
