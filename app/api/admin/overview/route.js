import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { getAuthSession, isSessionAdmin } from "@/lib/authOptions";
import User from "@/models/User";
import Check from "@/models/Check";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getAuthSession();
    if (!session?.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!isSessionAdmin(session)) {
      return NextResponse.json(
        { error: "Forbidden: Admin access required" },
        { status: 403 }
      );
    }

    await connectDB();

    const [totalUsers, totalChecks, highRiskChecks, mediumRiskChecks, lowRiskChecks, users, checks] =
      await Promise.all([
        User.countDocuments({}),
        Check.countDocuments({}),
        Check.countDocuments({ riskLevel: "high" }),
        Check.countDocuments({ riskLevel: "medium" }),
        Check.countDocuments({ riskLevel: "low" }),
        User.find({})
          .select("userId name email role provider createdAt")
          .sort({ createdAt: -1 })
          .limit(100)
          .lean(),
        Check.find({})
          .sort({ createdAt: -1 })
          .limit(100)
          .populate("userId", "userId name email")
          .lean(),
      ]);

    const highRiskRate =
      totalChecks > 0 ? Math.round((highRiskChecks / totalChecks) * 100) : 0;

    return NextResponse.json({
      stats: {
        totalUsers,
        totalChecks,
        highRiskChecks,
        mediumRiskChecks,
        lowRiskChecks,
        highRiskRate,
      },
      users: users.map((u) => ({
        id: String(u._id),
        userId: u.userId || "—",
        name: u.name,
        email: u.email,
        role: u.role || "user",
        provider: u.provider || "credentials",
        createdAt: u.createdAt,
      })),
      checks: checks.map((c) => {
        const owner = c.userId && typeof c.userId === "object" ? c.userId : null;
        return {
          _id: String(c._id),
          message: c.message,
          riskLevel: c.riskLevel,
          riskScore:
            typeof c.riskScore === "number"
              ? c.riskScore
              : c.riskLevel === "high"
                ? 88
                : c.riskLevel === "medium"
                  ? 55
                  : 15,
          reasons: c.reasons || [],
          advice: c.advice,
          language: c.language || "en",
          createdAt: c.createdAt,
          userPublicId: owner?.userId || c.userPublicId || "Guest",
          userEmail: owner?.email || c.userEmail || "Anonymous",
          userName: owner?.name || "Guest",
        };
      }),
    });
  } catch (error) {
    console.error("GET /api/admin/overview error:", error);
    return NextResponse.json(
      { error: "Failed to load admin dashboard data" },
      { status: 500 }
    );
  }
}
