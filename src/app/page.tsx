"use client";

import { useCallback, useRef, useState } from "react";
import {
  BusinessCardFields,
  EMPTY_FIELDS,
  FIELD_LABELS,
} from "@/lib/types";

type Status = "idle" | "scanning" | "ready" | "sending" | "sent" | "error";

export default function ScannerPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [fields, setFields] = useState<BusinessCardFields>(EMPTY_FIELDS);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);

  const processImage = useCallback(async (file: File) => {
    setError(null);
    setStatus("scanning");

    const previewUrl = URL.createObjectURL(file);
    setImagePreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return previewUrl;
    });

    try {
      const formData = new FormData();
      formData.append("image", file);

      const response = await fetch("/api/ocr", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Scan failed");
      }

      setFields(data.fields);
      setStatus("ready");
    } catch (err) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "Scan failed");
    }
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processImage(file);
    e.target.value = "";
  };

  const updateField = (key: keyof BusinessCardFields, value: string) => {
    setFields((prev) => ({ ...prev, [key]: value }));
    if (status === "sent") setStatus("ready");
  };

  const sendToGhl = async () => {
    setError(null);
    setStatus("sending");

    try {
      const response = await fetch("/api/ghl", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fields),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to send");
      }

      setStatus("sent");
    } catch (err) {
      setStatus("ready");
      setError(err instanceof Error ? err.message : "Failed to send to GHL");
    }
  };

  const reset = () => {
    setImagePreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setFields(EMPTY_FIELDS);
    setStatus("idle");
    setError(null);
  };

  const isScanning = status === "scanning";
  const canSend = status === "ready" || status === "sent";
  const isSending = status === "sending";

  return (
    <main className="mx-auto min-h-screen max-w-lg px-4 py-6 pb-10">
      <header className="mb-6 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">
          Business Card Scanner
        </h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Snap or upload a card, review, then send to GHL
        </p>
      </header>

      {status === "idle" && (
        <section className="space-y-3">
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-4 text-base font-medium text-white transition hover:bg-[var(--accent-hover)]"
          >
            <CameraIcon />
            Take Photo
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-4 text-base font-medium transition hover:bg-gray-50"
          >
            <UploadIcon />
            Upload Image
          </button>
        </section>
      )}

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFileChange}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />

      {imagePreview && (
        <section className="mt-6">
          <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imagePreview}
              alt="Business card"
              className="max-h-64 w-full object-contain"
            />
          </div>

          {isScanning && (
            <div className="mt-4 flex items-center justify-center gap-2 text-sm text-[var(--muted)]">
              <Spinner />
              Reading card…
            </div>
          )}
        </section>
      )}

      {(status === "ready" || status === "sent" || status === "sending") && (
        <section className="mt-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--muted)]">
              Extracted Fields
            </h2>
            <button
              type="button"
              onClick={reset}
              className="text-sm text-[var(--accent)] hover:underline"
            >
              New card
            </button>
          </div>

          <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
            {(Object.keys(FIELD_LABELS) as (keyof BusinessCardFields)[]).map(
              (key) => (
                <label key={key} className="block">
                  <span className="mb-1 block text-xs font-medium text-[var(--muted)]">
                    {FIELD_LABELS[key]}
                  </span>
                  {key === "notes" ? (
                    <textarea
                      value={fields[key]}
                      onChange={(e) => updateField(key, e.target.value)}
                      rows={2}
                      className="w-full rounded-lg border border-[var(--border)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)]"
                    />
                  ) : (
                    <input
                      type={
                        key === "email"
                          ? "email"
                          : key === "phone" || key === "mobile"
                            ? "tel"
                            : key === "website"
                              ? "url"
                              : "text"
                      }
                      value={fields[key]}
                      onChange={(e) => updateField(key, e.target.value)}
                      className="w-full rounded-lg border border-[var(--border)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)]"
                    />
                  )}
                </label>
              )
            )}
          </div>

          <button
            type="button"
            onClick={sendToGhl}
            disabled={isSending}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-4 text-base font-medium text-white transition hover:bg-[var(--accent-hover)] disabled:opacity-60"
          >
            {isSending ? (
              <>
                <Spinner />
                Sending…
              </>
            ) : status === "sent" ? (
              <>
                <CheckIcon />
                Sent — Send Again
              </>
            ) : (
              "Send to GHL"
            )}
          </button>

          {status === "sent" && (
            <p className="mt-2 text-center text-sm text-[var(--success)]">
              Contact sent to Go High Level successfully.
            </p>
          )}
        </section>
      )}

      {error && (
        <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-[var(--error)]">
          {error}
        </p>
      )}

      {status === "error" && imagePreview && (
        <button
          type="button"
          onClick={reset}
          className="mt-4 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm font-medium"
        >
          Try another card
        </button>
      )}
    </main>
  );
}

function Spinner() {
  return (
    <svg
      className="h-4 w-4 animate-spin"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
      />
    </svg>
  );
}

function CameraIcon() {
  return (
    <svg
      className="h-5 w-5"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"
      />
    </svg>
  );
}

function UploadIcon() {
  return (
    <svg
      className="h-5 w-5"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
      />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      className="h-5 w-5"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M5 13l4 4L19 7"
      />
    </svg>
  );
}
