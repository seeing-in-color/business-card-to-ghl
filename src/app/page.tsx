"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  BusinessCardFields,
  EMPTY_FIELDS,
  FIELD_LABELS,
} from "@/lib/types";
import {
  extractImageFromDataTransfer,
  prepareImageFile,
  readClipboardImage,
} from "@/lib/image-input";

type Status = "idle" | "scanning" | "ready" | "sending" | "sent" | "error";

const PRIMARY_FIELDS: (keyof BusinessCardFields)[] = [
  "firstName",
  "lastName",
  "title",
  "company",
  "email",
  "phone",
  "mobile",
  "website",
];

const ADDRESS_FIELDS: (keyof BusinessCardFields)[] = [
  "address",
  "city",
  "state",
  "zip",
  "country",
  "notes",
];

export default function ScannerPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const pasteTargetRef = useRef<HTMLDivElement>(null);

  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [fields, setFields] = useState<BusinessCardFields>(EMPTY_FIELDS);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [pasteMode, setPasteMode] = useState(false);
  const [pasteFocused, setPasteFocused] = useState(false);

  const focusPasteTarget = useCallback(() => {
    const element = pasteTargetRef.current;
    if (!element) return;
    element.textContent = "";
    element.focus();
  }, []);

  const processImage = useCallback(async (file: File) => {
    setError(null);
    setPasteMode(false);
    setStatus("scanning");

    let uploadFile = file;
    try {
      uploadFile = await prepareImageFile(file);
    } catch (err) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "Unsupported image format");
      return;
    }

    const previewUrl = URL.createObjectURL(uploadFile);
    setImagePreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return previewUrl;
    });

    try {
      const formData = new FormData();
      formData.append("image", uploadFile);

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

  const handlePastedFile = useCallback(
    async (file: File | null) => {
      if (!file) return;
      await processImage(file);
    },
    [processImage]
  );

  const handlePasteEvent = useCallback(
    async (event: ClipboardEvent) => {
      const file = extractImageFromDataTransfer(event.clipboardData);
      if (!file) return;

      event.preventDefault();
      if (pasteTargetRef.current) {
        pasteTargetRef.current.textContent = "";
      }
      await handlePastedFile(file);
    },
    [handlePastedFile]
  );

  const pasteFromClipboard = useCallback(async () => {
    setError(null);
    setPasteMode(true);

    try {
      const file = await readClipboardImage();
      if (file) {
        await handlePastedFile(file);
      }
    } catch {
      // The focused paste target handles iOS keyboard paste.
    }
  }, [handlePastedFile]);

  useLayoutEffect(() => {
    if (!pasteMode || status !== "idle") return;
    focusPasteTarget();
  }, [pasteMode, status, focusPasteTarget]);

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      void handlePasteEvent(event);
    };

    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [handlePasteEvent]);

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
    setPasteMode(false);
    setPasteFocused(false);
    setError(null);
  };

  const isScanning = status === "scanning";
  const isSending = status === "sending";
  const showResults =
    status === "ready" || status === "sent" || status === "sending";

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div
        className="glow-orb -left-32 -top-32 h-96 w-96 bg-indigo-600/20"
        aria-hidden
      />
      <div
        className="glow-orb -right-24 top-1/3 h-80 w-80 bg-violet-600/15"
        aria-hidden
      />
      <div
        className="glow-orb bottom-0 left-1/2 h-64 w-64 -translate-x-1/2 bg-indigo-500/10"
        aria-hidden
      />

      <main className="relative mx-auto max-w-lg px-4 py-8 pb-12">
        <header className="mb-8 text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-medium text-[var(--muted)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--success)]" />
            Powered by GPT-4o Vision
          </div>
          <h1 className="bg-gradient-to-b from-white to-zinc-400 bg-clip-text text-3xl font-semibold tracking-tight text-transparent">
            CardScan
          </h1>
          <p className="mt-2 text-sm text-[var(--muted)]">
            Capture a business card, review the fields, send to GHL
          </p>
        </header>

        {status === "idle" && (
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/80 p-6 backdrop-blur-xl">
            <div className="mb-6 flex flex-col items-center rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-elevated)] px-6 py-10 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
                <CardIcon />
              </div>
              <p className="text-sm font-medium text-zinc-200">
                Drop a business card photo here
              </p>
              <p className="mt-1 text-xs text-[var(--muted)]">
                Camera, upload, or paste from your clipboard
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="group flex flex-col items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-5 transition hover:border-indigo-500/40 hover:bg-[var(--surface-hover)]"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400 transition group-hover:bg-indigo-500/25">
                  <CameraIcon />
                </span>
                <span className="text-sm font-medium">Take Photo</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="group flex flex-col items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-5 transition hover:border-indigo-500/40 hover:bg-[var(--surface-hover)]"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400 transition group-hover:bg-indigo-500/25">
                  <UploadIcon />
                </span>
                <span className="text-sm font-medium">Upload</span>
              </button>
              <button
                type="button"
                onClick={pasteFromClipboard}
                className="group flex flex-col items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-5 transition hover:border-indigo-500/40 hover:bg-[var(--surface-hover)]"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400 transition group-hover:bg-indigo-500/25">
                  <PasteIcon />
                </span>
                <span className="text-sm font-medium">Paste</span>
              </button>
            </div>
            <p className="mt-3 text-center text-xs text-[var(--muted)]">
              {pasteMode
                ? "Tap Paste above your keyboard — no need to type in the box"
                : "Copy a photo, tap Paste, then confirm above your keyboard"}
            </p>

            {pasteMode && (
              <div className="mt-4">
                <button
                  type="button"
                  onClick={focusPasteTarget}
                  className="relative w-full rounded-xl border border-indigo-500/40 bg-[var(--bg-elevated)] text-left outline-none ring-2 ring-indigo-500/20 focus-within:ring-indigo-500/40"
                >
                  <div
                    ref={pasteTargetRef}
                    contentEditable
                    suppressContentEditableWarning
                    tabIndex={-1}
                    aria-label="Paste image here"
                    onFocus={() => setPasteFocused(true)}
                    onBlur={() => setPasteFocused(false)}
                    onPaste={(event) => {
                      void handlePasteEvent(event.nativeEvent);
                    }}
                    className="paste-target min-h-[88px] w-full px-4 py-4"
                  />
                  {!pasteFocused && (
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 px-4 text-center">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
                        <PasteIcon />
                      </span>
                      <p className="text-sm font-medium text-zinc-200">
                        Tap here and paste
                      </p>
                    </div>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPasteMode(false);
                    setPasteFocused(false);
                  }}
                  className="mt-2 w-full text-center text-xs text-[var(--muted)] hover:text-zinc-300"
                >
                  Cancel
                </button>
              </div>
            )}
          </section>
        )}

        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*,.heic,.heif"
          capture="environment"
          className="hidden"
          onChange={handleFileChange}
        />
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,.heic,.heif"
          className="hidden"
          onChange={handleFileChange}
        />

        {imagePreview && (
          <section className="mt-6">
            <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[0_0_40px_-12px_var(--accent-glow)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imagePreview}
                alt="Business card"
                className="max-h-72 w-full object-contain bg-[var(--bg-elevated)]"
              />
              {isScanning && (
                <div className="scan-line h-0.5 w-full" aria-hidden />
              )}
            </div>

            {isScanning && (
              <div className="mt-4 flex items-center justify-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--muted)]">
                <Spinner />
                Extracting contact details…
              </div>
            )}
          </section>
        )}

        {showResults && (
          <section className="mt-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-widest text-[var(--muted)]">
                Extracted Data
              </h2>
              <button
                type="button"
                onClick={reset}
                className="rounded-lg px-2 py-1 text-xs font-medium text-indigo-400 transition hover:bg-indigo-500/10 hover:text-indigo-300"
              >
                New scan
              </button>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)]/80 p-5 backdrop-blur-xl">
              <div className="grid grid-cols-2 gap-3">
                {PRIMARY_FIELDS.map((key) => (
                  <FieldInput
                    key={key}
                    fieldKey={key}
                    value={fields[key]}
                    onChange={updateField}
                    span={key === "company" || key === "website" ? 2 : 1}
                  />
                ))}
              </div>

              <div className="my-4 h-px bg-[var(--border)]" />

              <div className="grid grid-cols-2 gap-3">
                {ADDRESS_FIELDS.map((key) => (
                  <FieldInput
                    key={key}
                    fieldKey={key}
                    value={fields[key]}
                    onChange={updateField}
                    span={key === "address" || key === "notes" ? 2 : 1}
                  />
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={sendToGhl}
              disabled={isSending}
              className="group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-indigo-600 px-4 py-4 text-sm font-semibold text-white shadow-[0_0_24px_-4px_var(--accent-glow)] transition hover:bg-indigo-500 disabled:opacity-50"
            >
              {isSending ? (
                <>
                  <Spinner />
                  Sending to GHL…
                </>
              ) : status === "sent" ? (
                <>
                  <CheckIcon />
                  Sent — Send Again
                </>
              ) : (
                <>
                  <SendIcon />
                  Send to GHL
                </>
              )}
            </button>

            {status === "sent" && (
              <p className="flex items-center justify-center gap-2 text-center text-sm text-[var(--success)]">
                <CheckIcon />
                Contact delivered to Go High Level
              </p>
            )}
          </section>
        )}

        {error && (
          <div className="mt-4 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-[var(--error)]">
            {error}
          </div>
        )}

        {status === "error" && imagePreview && (
          <button
            type="button"
            onClick={reset}
            className="mt-4 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm font-medium transition hover:bg-[var(--surface-hover)]"
          >
            Try another card
          </button>
        )}

        <footer className="mt-10 text-center text-xs text-zinc-600">
          Life in Color · Business Card Scanner
        </footer>
      </main>
    </div>
  );
}

function FieldInput({
  fieldKey,
  value,
  onChange,
  span = 1,
}: {
  fieldKey: keyof BusinessCardFields;
  value: string;
  onChange: (key: keyof BusinessCardFields, value: string) => void;
  span?: 1 | 2;
}) {
  const inputClass =
    "w-full rounded-lg border border-[var(--border)] bg-[var(--input-bg)] px-3 py-2.5 text-sm outline-none transition placeholder:text-zinc-600 focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/30";

  return (
    <label className={span === 2 ? "col-span-2 block" : "block"}>
      <span className="mb-1.5 block text-[11px] font-medium uppercase tracking-wide text-zinc-500">
        {FIELD_LABELS[fieldKey]}
      </span>
      {fieldKey === "notes" ? (
        <textarea
          value={value}
          onChange={(e) => onChange(fieldKey, e.target.value)}
          rows={2}
          className={inputClass}
        />
      ) : (
        <input
          type={
            fieldKey === "email"
              ? "email"
              : fieldKey === "phone" || fieldKey === "mobile"
                ? "tel"
                : fieldKey === "website"
                  ? "url"
                  : "text"
          }
          value={value}
          onChange={(e) => onChange(fieldKey, e.target.value)}
          className={inputClass}
        />
      )}
    </label>
  );
}

function Spinner() {
  return (
    <svg
      className="h-4 w-4 animate-spin text-indigo-400"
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

function CardIcon() {
  return (
    <svg
      className="h-7 w-7 text-indigo-400"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={1.5}
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5z"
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

function PasteIcon() {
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
        d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
      />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg
      className="h-4 w-4"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={2}
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5"
      />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      className="h-4 w-4"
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
