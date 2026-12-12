"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  open: boolean;
  onClose: () => void;
  onCapture: (file: File) => void;
  onUsePicker: () => void;
};

type CaptureMode = "photo" | "video";

export default function MobileCamera({
  open,
  onClose,
  onCapture,
  onUsePicker,
}: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const discardRecordingRef = useRef(false);

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState("");
  const [starting, setStarting] = useState(false);
  const [mode, setMode] = useState<CaptureMode>("photo");
  const [recording, setRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  useEffect(() => {
    if (!open) return;

    let cancelled = false;

    async function startCamera() {
      setCameraError("");

      if (
        !window.isSecureContext ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        setCameraError(
          "Direct camera access needs a secure HTTPS connection. You can use your phone's camera picker instead."
        );
        return;
      }

      setStarting(true);

      try {
        let cameraStream: MediaStream;

        try {
          cameraStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: "environment" } },
            audio: true,
          });
        } catch {
          cameraStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: "environment" } },
            audio: false,
          });
        }

        if (cancelled) {
          cameraStream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = cameraStream;
        setStream(cameraStream);
      } catch (error) {
        console.error("Camera access error:", error);
        setCameraError(
          "We couldn't open your camera. Check browser permissions or use the camera picker."
        );
      } finally {
        if (!cancelled) setStarting(false);
      }
    }

    void startCamera();

    return () => {
      cancelled = true;
      discardRecordingRef.current = true;

      if (recorderRef.current?.state === "recording") {
        recorderRef.current.stop();
      }

      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      recorderRef.current = null;
    };
  }, [open]);

  useEffect(() => {
    const video = videoRef.current;

    if (!stream || !video) return;

    video.srcObject = stream;
    void video.play().catch((error) => {
      console.error("Camera preview could not start:", error);
    });
  }, [stream]);

  useEffect(() => {
    if (!recording) return;

    const interval = window.setInterval(() => {
      setRecordingSeconds((seconds) => seconds + 1);
    }, 1000);

    return () => window.clearInterval(interval);
  }, [recording]);

  function stopTracks() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setStream(null);
  }

  function closeCamera() {
    discardRecordingRef.current = true;

    if (recorderRef.current?.state === "recording") {
      recorderRef.current.stop();
    }

    recorderRef.current = null;
    setRecording(false);
    stopTracks();
    onClose();
  }

  function capturePhoto() {
    const video = videoRef.current;

    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraError("Your camera is not ready yet. Please try again.");
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const context = canvas.getContext("2d");

    if (!context) {
      setCameraError("Unable to capture this photograph.");
      return;
    }

    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setCameraError("The photograph could not be captured.");
          return;
        }

        const file = new File(
          [blob],
          `shared-gallery-${Date.now()}.jpg`,
          { type: "image/jpeg" }
        );

        onCapture(file);
        closeCamera();
      },
      "image/jpeg",
      0.92
    );
  }

  function startRecording() {
    if (!streamRef.current) return;

    if (typeof MediaRecorder === "undefined") {
      setCameraError(
        "Video recording is not supported by this browser. Please use the phone camera picker."
      );
      return;
    }

    try {
      const mimeCandidates = [
        "video/mp4",
        "video/webm;codecs=vp9,opus",
        "video/webm;codecs=vp8,opus",
        "video/webm",
      ];

      const mimeType = mimeCandidates.find((type) =>
        MediaRecorder.isTypeSupported(type)
      );

      const recorder = mimeType
        ? new MediaRecorder(streamRef.current, { mimeType })
        : new MediaRecorder(streamRef.current);

      chunksRef.current = [];
      discardRecordingRef.current = false;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const chunks = chunksRef.current;
        chunksRef.current = [];

        if (discardRecordingRef.current || chunks.length === 0) return;

        const actualMimeType =
          recorder.mimeType || chunks[0].type || "video/webm";

        const extension = actualMimeType.includes("mp4") ? "mp4" : "webm";

        const blob = new Blob(chunks, { type: actualMimeType });

        const file = new File(
          [blob],
          `shared-gallery-${Date.now()}.${extension}`,
          { type: actualMimeType }
        );

        onCapture(file);
        stopTracks();
        onClose();
      };

      recorder.onerror = () => {
        setCameraError("Video recording failed. Please try again.");
        setRecording(false);
      };

      recorderRef.current = recorder;
      recorder.start(1000);
      setRecordingSeconds(0);
      setRecording(true);
      setCameraError("");
    } catch (error) {
      console.error("Video recording error:", error);
      setCameraError(
        "Your browser could not start video recording. Please use the phone camera picker."
      );
    }
  }

  function stopRecording() {
    if (recorderRef.current?.state === "recording") {
      recorderRef.current.stop();
      setRecording(false);
    }
  }

  function formatTime(seconds: number) {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;

    return `${String(minutes).padStart(2, "0")}:${String(
      remainingSeconds
    ).padStart(2, "0")}`;
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[1100] flex flex-col bg-[#111611] text-white"
      role="dialog"
      aria-modal="true"
      aria-label="Capture a photo or video"
    >
      <header className="flex items-center justify-between px-5 py-5">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-[#d9c394]">
            Camera
          </p>
          <h2 className="mt-1 font-display text-2xl">
            Capture your memories
          </h2>
        </div>

        <button
          type="button"
          onClick={closeCamera}
          aria-label="Close camera"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-white/20 text-2xl"
        >
          ×
        </button>
      </header>

      <div className="flex justify-center gap-3 px-5 pb-4">
        <button
          type="button"
          onClick={() => setMode("photo")}
          disabled={recording}
          className={`rounded-full px-6 py-2 text-sm font-semibold transition ${
            mode === "photo"
              ? "bg-[#e5d6b5] text-[#26382c]"
              : "border border-white/20 text-white/75"
          }`}
        >
          Photo
        </button>

        <button
          type="button"
          onClick={() => setMode("video")}
          disabled={recording}
          className={`rounded-full px-6 py-2 text-sm font-semibold transition ${
            mode === "video"
              ? "bg-[#e5d6b5] text-[#26382c]"
              : "border border-white/20 text-white/75"
          }`}
        >
          Video
        </button>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center px-3">
        {stream ? (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="max-h-full w-full rounded-2xl bg-black object-contain"
          />
        ) : (
          <div className="mx-auto max-w-md px-6 text-center">
            <div className="text-5xl">??</div>

            <p className="mt-5 text-sm leading-7 text-white/75">
              {starting
                ? "Opening your camera..."
                : cameraError || "Preparing your camera..."}
            </p>

            {!starting && (
              <button
                type="button"
                onClick={onUsePicker}
                className="mt-7 rounded-full bg-[#e5d6b5] px-6 py-3 text-sm font-semibold text-[#26382c]"
              >
                Use phone camera picker
              </button>
            )}
          </div>
        )}
      </div>

      <footer className="flex flex-col items-center gap-4 px-5 pb-8 pt-5">
        {stream && (
          <>
            {recording && (
              <p className="text-sm font-semibold tabular-nums text-[#e5d6b5]">
                <span className="mr-2 inline-block h-2 w-2 animate-pulse rounded-full bg-red-500" />
                Recording {formatTime(recordingSeconds)}
              </p>
            )}

            {mode === "photo" && !recording && (
              <button
                type="button"
                onClick={capturePhoto}
                className="flex min-h-16 min-w-16 items-center justify-center rounded-full border-[5px] border-white bg-[#e5d6b5] shadow-xl"
                aria-label="Capture photograph"
              >
                <span className="h-10 w-10 rounded-full bg-[#304936]" />
              </button>
            )}

            {mode === "video" && !recording && (
              <button
                type="button"
                onClick={startRecording}
                className="flex h-16 w-16 items-center justify-center rounded-full border-[5px] border-white bg-red-600 shadow-xl"
                aria-label="Start video recording"
              >
                <span className="h-7 w-7 rounded-full bg-white" />
              </button>
            )}

            {mode === "video" && recording && (
              <button
                type="button"
                onClick={stopRecording}
                className="flex h-16 w-16 items-center justify-center rounded-full border-[5px] border-white bg-red-600 shadow-xl"
                aria-label="Stop video recording"
              >
                <span className="h-6 w-6 rounded bg-white" />
              </button>
            )}
          </>
        )}

        <p className="text-xs text-white/50">
          Your captured photo or video will be added to your selection.
        </p>
      </footer>
    </div>
  );
}
