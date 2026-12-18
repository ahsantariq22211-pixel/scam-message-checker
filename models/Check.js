import mongoose from "mongoose";

const CheckSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: false,
      index: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    riskLevel: {
      type: String,
      enum: ["low", "medium", "high"],
      required: true,
    },
    reasons: {
      type: [String],
      required: true,
      default: [],
    },
    advice: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

CheckSchema.index({ createdAt: -1 });
CheckSchema.index({ userId: 1, createdAt: -1 });

const Check = mongoose.models.Check || mongoose.model("Check", CheckSchema);

export default Check;
