import { NextRequest, NextResponse } from "next/server";
import { BusinessCardFields, toGhlPayload } from "@/lib/types";

export async function POST(request: NextRequest) {
  try {
    const webhookUrl = process.env.GHL_WEBHOOK_URL;
    if (!webhookUrl) {
      return NextResponse.json(
        { error: "GHL_WEBHOOK_URL is not configured" },
        { status: 500 }
      );
    }

    const fields = (await request.json()) as BusinessCardFields;

    if (!fields.email?.trim() && !fields.phone?.trim() && !fields.mobile?.trim()) {
      return NextResponse.json(
        { error: "Email or phone is required to send to GHL" },
        { status: 400 }
      );
    }

    const payload = toGhlPayload(fields);

    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const text = await response.text();
      return NextResponse.json(
        { error: `GHL webhook failed: ${response.status} ${text}` },
        { status: 502 }
      );
    }

    return NextResponse.json({ success: true, payload });
  } catch (error) {
    console.error("GHL webhook error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to send to GHL";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
