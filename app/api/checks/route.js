import { NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { askModelForJSON } from "@/lib/ai";
import { SCAM_PROMPT } from "@/lib/prompts";
import Check from "@/models/Check";

const checkInputSchema = z.object({
  message: z
    .string()
    .trim()
    .min(10, "Message must be at least 10 characters long")
    .max(3000, "Message must be at most 3000 characters long"),
});

const aiResultSchema = z.object({
  riskLevel: z.preprocess(
    (val) => (typeof val === "string" ? val.trim().toLowerCase() : val),
    z.enum(["low", "medium", "high"])
  ),
  reasons: z
    .array(z.string().trim().min(1))
    .min(1, "AI response must include at least one reason"),
  advice: z.string().trim().min(1, "AI response must include advice"),
});

export async function GET() {
  try {
    await connectDB();

    const checks = await Check.find({})
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    return NextResponse.json({ checks });
  } catch (error) {
    console.error("GET /api/checks error:", error);
    const errorMessage =
      process.env.NODE_ENV !== "production" && error?.message
        ? `Failed to load check history: ${error.message}`
        : "Failed to load check history";
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    const parsedInput = checkInputSchema.safeParse(body);
    if (!parsedInput.success) {
      return NextResponse.json(
        { error: parsedInput.error.issues[0]?.message || "Invalid message" },
        { status: 400 }
      );
    }

    let rawAiResult;
    try {
      rawAiResult = await askModelForJSON(SCAM_PROMPT, parsedInput.data.message);
    } catch (aiError) {
      console.error("AI analysis error:", aiError);
      const aiMessage =
        process.env.NODE_ENV !== "production" && aiError?.message
          ? `AI error: ${aiError.message}`
          : "Failed to analyze message with AI. Please check your AI configuration and try again.";
      return NextResponse.json({ error: aiMessage }, { status: 502 });
    }

    const parsedAi = aiResultSchema.safeParse(rawAiResult);
    if (!parsedAi.success) {
      console.error("Invalid AI JSON schema:", rawAiResult, parsedAi.error.issues);
      const schemaMessage =
        process.env.NODE_ENV !== "production"
          ? `AI returned invalid JSON schema: ${parsedAi.error.issues[0]?.message || "Unknown schema mismatch"}`
          : "AI returned an invalid analysis format. Please try again.";
      return NextResponse.json({ error: schemaMessage }, { status: 502 });
    }

    await connectDB();

    const savedCheck = await Check.create({
      message: parsedInput.data.message,
      riskLevel: parsedAi.data.riskLevel,
      reasons: parsedAi.data.reasons,
      advice: parsedAi.data.advice,
    });

    return NextResponse.json(savedCheck, { status: 201 });
  } catch (error) {
    console.error("POST /api/checks error:", error);
    const errorMessage =
      process.env.NODE_ENV !== "production" && error?.message
        ? `Failed to check message: ${error.message}`
        : "Failed to check message. Please try again.";
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
