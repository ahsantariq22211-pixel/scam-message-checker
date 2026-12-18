import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { getAuthSession } from "@/lib/authOptions";
import Check from "@/models/Check";

export async function DELETE(_request, context) {
  try {
    const session = await getAuthSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (session.user.role !== "admin") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    const { id } = await context.params;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid check ID" }, { status: 400 });
    }

    await connectDB();

    const deleted = await Check.findByIdAndDelete(id);
    if (!deleted) {
      return NextResponse.json({ error: "Check not found" }, { status: 404 });
    }

    return NextResponse.json({ ok: true, id });
  } catch (error) {
    console.error("DELETE /api/admin/checks/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete check" },
      { status: 500 }
    );
  }
}
