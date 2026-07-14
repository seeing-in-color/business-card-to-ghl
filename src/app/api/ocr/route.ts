import { NextRequest, NextResponse } from "next/server";
import { extractBusinessCard } from "@/lib/ocr";

export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("image");

    if (!file || !(file instanceof Blob)) {
      return NextResponse.json(
        { error: "No image provided" },
        { status: 400 }
      );
    }

    const mimeType = file.type || "image/jpeg";
    const isImage =
      mimeType.startsWith("image/") ||
      mimeType === "application/octet-stream" ||
      !mimeType;

    if (!isImage) {
      return NextResponse.json(
        { error: "File must be an image" },
        { status: 400 }
      );
    }

    const normalizedMime = mimeType.startsWith("image/")
      ? mimeType
      : "image/jpeg";

    const buffer = Buffer.from(await file.arrayBuffer());
    const imageBase64 = buffer.toString("base64");
    const fields = await extractBusinessCard(imageBase64, normalizedMime);

    return NextResponse.json({ fields });
  } catch (error) {
    console.error("OCR error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to process image";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
