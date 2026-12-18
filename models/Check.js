import mongoose from "mongoose";

const CheckSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: false,
      index: true,
    },
    userPublicId: {
      type: String,
      required: false,
      trim: true,
    },
    userEmail: {
      type: String,
      required: false,
      lowercase: true,
      trim: true,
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
    riskScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 50,
    },
    language: {
      type: String,
      enum: ["en", "roman-urdu"],
      default: "en",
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
CheckSchema.index({ riskLevel: 1, createdAt: -1 });

const Check = mongoose.models.Check || mongoose.model("Check", CheckSchema);

export default Check;
