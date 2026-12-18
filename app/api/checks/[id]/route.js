import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { getAuthSession, isSessionAdmin } from "@/lib/authOptions";
import Check from "@/models/Check";

export const dynamic = "force-dynamic";

export async function DELETE(_request, context) {
  try {
    const session = await getAuthSession();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid check ID" }, { status: 400 });
    }

    await connectDB();

    const existing = await Check.findById(id);
    if (!existing) {
      return NextResponse.json({ error: "Check not found" }, { status: 404 });
    }

    const isOwner =
      existing.userId && existing.userId.toString() === session.user.id;
    const isAdmin = isSessionAdmin(session);

    if (!isOwner && !isAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await existing.deleteOne();

    return NextResponse.json({ ok: true, id });
  } catch (error) {
    console.error("DELETE /api/checks/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete check" },
      { status: 500 }
    );
  }
}
