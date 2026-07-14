import OpenAI from "openai";
import { BusinessCardFields, EMPTY_FIELDS } from "./types";

const SYSTEM_PROMPT = `You are an expert business card OCR system. Extract every piece of contact information from the image with maximum accuracy.

Rules:
- Read all text carefully, including small print, logos near text, and multi-line addresses.
- Split person names into firstName and lastName when possible.
- Normalize phone numbers to digits with optional formatting (keep country codes if visible).
- Extract full email addresses exactly as printed.
- For websites, include the domain; add https:// if missing.
- Parse addresses into address, city, state, zip, country when possible.
- Put any extra info (taglines, social handles, fax, etc.) in notes.
- Use empty string for fields not found on the card.
- Return ONLY valid JSON matching the schema.`;

const FIELD_SCHEMA = {
  type: "object",
  properties: {
    firstName: { type: "string" },
    lastName: { type: "string" },
    title: { type: "string" },
    company: { type: "string" },
    email: { type: "string" },
    phone: { type: "string" },
    mobile: { type: "string" },
    website: { type: "string" },
    address: { type: "string" },
    city: { type: "string" },
    state: { type: "string" },
    zip: { type: "string" },
    country: { type: "string" },
    notes: { type: "string" },
  },
  required: [
    "firstName",
    "lastName",
    "title",
    "company",
    "email",
    "phone",
    "mobile",
    "website",
    "address",
    "city",
    "state",
    "zip",
    "country",
    "notes",
  ],
  additionalProperties: false,
};

export async function extractBusinessCard(
  imageBase64: string,
  mimeType: string
): Promise<BusinessCardFields> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not configured");
  }

  const openai = new OpenAI({ apiKey });

  const response = await openai.chat.completions.create({
    model: "gpt-4o",
    temperature: 0,
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "business_card",
        strict: true,
        schema: FIELD_SCHEMA,
      },
    },
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: "Extract all contact fields from this business card image.",
          },
          {
            type: "image_url",
            image_url: {
              url: `data:${mimeType};base64,${imageBase64}`,
              detail: "high",
            },
          },
        ],
      },
    ],
  });

  const content = response.choices[0]?.message?.content;
  if (!content) {
    throw new Error("No OCR result returned");
  }

  const parsed = JSON.parse(content) as BusinessCardFields;
  return { ...EMPTY_FIELDS, ...parsed };
}
