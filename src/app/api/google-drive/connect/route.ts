
import { randomBytes, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createGoogleOAuthClient } from "@/lib/server/google-drive";



function isValidSecret(provided: string, expected: string) {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  try {
    const expectedSecret = process.env.GOOGLE_DRIVE_SETUP_SECRET;

    if (!expectedSecret) {
      return NextResponse.json(
        { error: "Google Drive setup is not configured." },
        { status: 500 }
      );
    }

    const body = (await request.json()) as { secret?: unknown };
    const providedSecret =
      typeof body.secret === "string" ? body.secret : "";

    if (!isValidSecret(providedSecret, expectedSecret)) {
      return NextResponse.json(
        { error: "The setup secret is incorrect." },
        { status: 401 }
      );
    }

    const state = randomBytes(32).toString("hex");
    const oauth = createGoogleOAuthClient();

    const authUrl = oauth.generateAuthUrl({
      access_type: "offline",
      prompt: "consent",
      scope: ["https://www.googleapis.com/auth/drive.file"],
      state,
    });

    const response = NextResponse.json({ authUrl });

    response.cookies.set("google_drive_oauth_state", state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/api/google-drive",
      maxAge: 10 * 60,
    });

    return response;
  } catch (error) {
    console.error("Google Drive connect error:", error);
    return NextResponse.json(
      { error: "Could not start Google Drive authorization." },
      { status: 500 }
    );
  }
}
