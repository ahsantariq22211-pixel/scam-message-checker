import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import User, {
  generateNextUserId,
  getAdminEmail,
  isAdminEmail,
} from "@/models/User";

export const dynamic = "force-dynamic";

const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(80, "Name must be at most 80 characters"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please enter a valid email address"),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters")
    .max(128, "Password must be at most 128 characters"),
});

export async function POST(request) {
  try {
    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request body. Please try again." },
        { status: 400 }
      );
    }

    const sanitizedBody = {
      name: typeof body?.name === "string" ? body.name.trim() : "",
      email:
        typeof body?.email === "string"
          ? body.email.trim().toLowerCase()
          : "",
      password: typeof body?.password === "string" ? body.password : "",
    };

    const parsed = registerSchema.safeParse(sanitizedBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message || "Invalid registration details",
        },
        { status: 400 }
      );
    }

    const { name, email, password } = parsed.data;
    const normalizedEmail = email.trim().toLowerCase();

    await connectDB();

    const existingUser = await User.findOne({ email: normalizedEmail }).lean();
    if (existingUser) {
      return NextResponse.json(
        { error: "An account with this email already exists. Please sign in instead." },
        { status: 409 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const publicUserId = await generateNextUserId();
    const adminEmail = getAdminEmail();
    const role =
      normalizedEmail === adminEmail || isAdminEmail(normalizedEmail)
        ? "admin"
        : "user";

    const user = await User.create({
      userId: publicUserId,
      name,
      email: normalizedEmail,
      password: hashedPassword,
      role,
      provider: "credentials",
    });

    return NextResponse.json(
      {
        user: {
          id: user._id.toString(),
          userId: user.userId,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (error?.code === 11000) {
      return NextResponse.json(
        { error: "An account with this email already exists. Please sign in instead." },
        { status: 409 }
      );
    }
    console.error("[FraudRadar Register] Error:", error);
    const readableMessage =
      error?.message &&
      (error.message.includes("MONGODB_URI") ||
        error.message.includes("Database"))
        ? error.message
        : process.env.NODE_ENV !== "production" && error?.message
          ? `Failed to register: ${error.message}`
          : "Could not create your account right now. Please try again in a moment.";
    return NextResponse.json({ error: readableMessage }, { status: 500 });
  }
}
