import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { getAuthSession } from "@/lib/authOptions";
import { askModelForJSON } from "@/lib/ai";
import { buildScamPrompt } from "@/lib/prompts";
import Check from "@/models/Check";

const checkInputSchema = z.object({
  message: z
    .string()
    .trim()
    .min(10, "Message must be at least 10 characters long")
    .max(3000, "Message must be at most 3000 characters long"),
  language: z.enum(["en", "roman-urdu"]).optional().default("en"),
  save: z.boolean().optional().default(true),
});

const aiResultSchema = z.object({
  riskLevel: z.preprocess(
    (val) => (typeof val === "string" ? val.trim().toLowerCase() : val),
    z.enum(["low", "medium", "high"])
  ),
  riskScore: z.preprocess((val) => {
    const num = Number(val);
    if (Number.isFinite(num)) {
      return Math.max(0, Math.min(100, Math.round(num)));
    }
    return undefined;
  }, z.number().int().min(0).max(100).optional()),
  reasons: z
    .array(z.string().trim().min(1))
    .min(1, "AI response must include at least one reason"),
  advice: z.string().trim().min(1, "AI response must include advice"),
});

function defaultScoreForRisk(riskLevel) {
  if (riskLevel === "high") return 88;
  if (riskLevel === "medium") return 55;
  return 15;
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeCheck(doc) {
  const riskScore =
    typeof doc.riskScore === "number"
      ? doc.riskScore
      : defaultScoreForRisk(doc.riskLevel);
  return {
    ...doc,
    _id: String(doc._id),
    userId: doc.userId ? String(doc.userId) : null,
    riskScore,
    language: doc.language || "en",
  };
}

export async function GET(request) {
  try {
    const session = await getAuthSession();
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") || "").trim();
    const risk = (searchParams.get("risk") || "all").trim().toLowerCase();
    const limitParam = Number(searchParams.get("limit") || 50);
    const limit = Number.isFinite(limitParam)
      ? Math.max(1, Math.min(100, Math.floor(limitParam)))
      : 50;

    await connectDB();

    const baseFilter =
      session?.user?.id && mongoose.Types.ObjectId.isValid(session.user.id)
        ? { userId: new mongoose.Types.ObjectId(session.user.id) }
        : { userId: { $exists: false } };

    const listFilter = { ...baseFilter };
    if (["low", "medium", "high"].includes(risk)) {
      listFilter.riskLevel = risk;
    }
    if (q) {
      const regex = new RegExp(escapeRegex(q), "i");
      listFilter.$or = [
        { message: regex },
        { advice: regex },
        { reasons: regex },
      ];
    }

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [rawChecks, totalChecks, highRiskCount, safeCount, mediumCount, todayCount] =
      await Promise.all([
        Check.find(listFilter).sort({ createdAt: -1 }).limit(limit).lean(),
        Check.countDocuments(baseFilter),
        Check.countDocuments({ ...baseFilter, riskLevel: "high" }),
        Check.countDocuments({ ...baseFilter, riskLevel: "low" }),
        Check.countDocuments({ ...baseFilter, riskLevel: "medium" }),
        Check.countDocuments({
          ...baseFilter,
          createdAt: { $gte: startOfToday },
        }),
      ]);

    const checks = rawChecks.map(normalizeCheck);

    return NextResponse.json({
      checks,
      stats: {
        totalChecks,
        highRiskCount,
        safeCount,
        mediumCount,
        todayCount,
        lastCheckedAt: checks[0]?.createdAt || null,
      },
    });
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
    const session = await getAuthSession();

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

    const { message, language, save } = parsedInput.data;

    let rawAiResult;
    try {
      rawAiResult = await askModelForJSON(buildScamPrompt(language), message);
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

    const riskScore =
      typeof parsedAi.data.riskScore === "number"
        ? parsedAi.data.riskScore
        : defaultScoreForRisk(parsedAi.data.riskLevel);

    if (!save) {
      return NextResponse.json(
        {
          _id: `temp-${Date.now()}`,
          message,
          riskLevel: parsedAi.data.riskLevel,
          riskScore,
          language,
          reasons: parsedAi.data.reasons,
          advice: parsedAi.data.advice,
          createdAt: new Date().toISOString(),
          saved: false,
        },
        { status: 200 }
      );
    }

    await connectDB();

    const docPayload = {
      message,
      riskLevel: parsedAi.data.riskLevel,
      riskScore,
      language,
      reasons: parsedAi.data.reasons,
      advice: parsedAi.data.advice,
    };

    if (session?.user?.id && mongoose.Types.ObjectId.isValid(session.user.id)) {
      docPayload.userId = new mongoose.Types.ObjectId(session.user.id);
      docPayload.userPublicId = session.user.userId || undefined;
      docPayload.userEmail = session.user.email || undefined;
    }

    const savedCheck = await Check.create(docPayload);

    return NextResponse.json(
      { ...normalizeCheck(savedCheck.toObject()), saved: true },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/checks error:", error);
    const errorMessage =
      process.env.NODE_ENV !== "production" && error?.message
        ? `Failed to check message: ${error.message}`
        : "Failed to check message. Please try again.";
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const session = await getAuthSession();
    if (!session?.user?.id || !mongoose.Types.ObjectId.isValid(session.user.id)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectDB();

    const result = await Check.deleteMany({
      userId: new mongoose.Types.ObjectId(session.user.id),
    });

    return NextResponse.json({
      ok: true,
      deletedCount: result.deletedCount || 0,
    });
  } catch (error) {
    console.error("DELETE /api/checks error:", error);
    return NextResponse.json(
      { error: "Failed to clear history" },
      { status: 500 }
    );
  }
}
