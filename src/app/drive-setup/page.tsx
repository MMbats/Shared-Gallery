
"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";

const statusMessages: Record<string, string> = {
  connected:
    "Google Drive connected successfully. Your backup folder has been created.",
  "google-denied":
    "Google authorization was cancelled.",
  "invalid-state":
    "The authorization session was invalid or expired. Please try again.",
  "missing-refresh-token":
    "Google did not provide a refresh token. Please try again and approve access.",
  "connection-failed":
    "The connection could not be completed. Check the server logs for details.",
};

export default function DriveSetupPage() {
  const [secret, setSecret] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const status = new URLSearchParams(window.location.search).get("status");
    const nextMessage = status ? statusMessages[status] : "";

    if (nextMessage) {
      const frame = window.requestAnimationFrame(() => {
        setMessage(nextMessage);
      });

      return () => window.cancelAnimationFrame(frame);
    }
  }, []);

  async function handleConnect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setBusy(true);
    setMessage("");

    try {
      const response = await fetch("/api/google-drive/connect", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ secret }),
      });

      const data = (await response.json()) as {
        authUrl?: string;
        error?: string;
      };

      if (!response.ok || !data.authUrl) {
        throw new Error(
          data.error || "Could not start Google Drive connection."
        );
      }

      window.location.assign(data.authUrl);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );

      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f4ed] px-5 py-12 text-[#26382f]">
      <section className="w-full max-w-md rounded-2xl border border-[#e5dfd2] bg-white p-7 shadow-sm">
        <p className="mb-2 text-xs uppercase tracking-[0.25em] text-[#9b8050]">
          Shared Gallery
        </p>

        <h1 className="font-serif text-3xl">
          Google Drive Backup Setup
        </h1>

        <p className="mt-3 text-sm leading-6 text-[#66736b]">
          Connect your Google account to store automatic backups of the
          photos and videos shared in the gallery.
        </p>

        <form onSubmit={handleConnect} className="mt-7 space-y-4">
          <label
            htmlFor="setup-secret"
            className="block text-sm font-medium"
          >
            Private setup secret
          </label>

          <input
            id="setup-secret"
            type="password"
            autoComplete="off"
            required
            value={secret}
            onChange={(event) => setSecret(event.target.value)}
            className="w-full rounded-lg border border-[#d9d4c9] bg-[#fffefa] px-4 py-3 text-sm outline-none focus:border-[#8b9a83]"
            placeholder="Enter your setup secret"
          />

          <button
            type="submit"
            disabled={busy || !secret}
            className="w-full rounded-lg bg-[#344b3d] px-5 py-3 text-sm font-medium text-white transition hover:bg-[#26382f] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? "Connecting..." : "Connect Google Drive"}
          </button>
        </form>

        {message && (
          <p
            role="status"
            className="mt-5 rounded-lg bg-[#f4f1e9] p-3 text-sm leading-6"
          >
            {message}
          </p>
        )}

        <p className="mt-6 text-xs leading-5 text-[#7b837d]">
          This page is for private setup only. Do not share your setup secret.
        </p>
      </section>
    </main>
  );
}
