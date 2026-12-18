import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { getAuthSession } from "@/lib/authOptions";
import User, { generateNextUserId } from "@/models/User";

export const dynamic = "force-dynamic";

const settingsSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  preferences: z
    .object({
      autoSave: z.boolean().optional(),
      language: z.enum(["en", "roman-urdu"]).optional(),
      theme: z.enum(["light", "dark"]).optional(),
    })
    .optional(),
});

export async function GET() {
  try {
    const session = await getAuthSession();
    if (!session?.user?.id || !mongoose.Types.ObjectId.isValid(session.user.id)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectDB();

    const user = await User.findById(session.user.id);
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (!user.userId) {
      user.userId = await generateNextUserId();
      await user.save();
    }

    return NextResponse.json({
      user: {
        id: user._id.toString(),
        userId: user.userId,
        name: user.name,
        email: user.email,
        role: user.role,
        provider: user.provider || "credentials",
        createdAt: user.createdAt,
        preferences: {
          autoSave: user.preferences?.autoSave ?? true,
          language: user.preferences?.language || "en",
          theme: user.preferences?.theme || "light",
        },
      },
    });
  } catch (error) {
    console.error("GET /api/user/settings error:", error);
    return NextResponse.json(
      { error: "Failed to load settings" },
      { status: 500 }
    );
  }
}

export async function PATCH(request) {
  try {
    const session = await getAuthSession();
    if (!session?.user?.id || !mongoose.Types.ObjectId.isValid(session.user.id)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }

    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid settings" },
        { status: 400 }
      );
    }

    await connectDB();

    const user = await User.findById(session.user.id);
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (parsed.data.name) {
      user.name = parsed.data.name;
    }
    if (parsed.data.preferences) {
      user.preferences = {
        autoSave:
          parsed.data.preferences.autoSave ?? user.preferences?.autoSave ?? true,
        language:
          parsed.data.preferences.language ?? user.preferences?.language ?? "en",
        theme:
          parsed.data.preferences.theme ?? user.preferences?.theme ?? "light",
      };
    }

    await user.save();

    return NextResponse.json({
      user: {
        id: user._id.toString(),
        userId: user.userId,
        name: user.name,
        email: user.email,
        role: user.role,
        provider: user.provider || "credentials",
        createdAt: user.createdAt,
        preferences: user.preferences,
      },
    });
  } catch (error) {
    console.error("PATCH /api/user/settings error:", error);
    return NextResponse.json(
      { error: "Failed to save settings" },
      { status: 500 }
    );
  }
}
