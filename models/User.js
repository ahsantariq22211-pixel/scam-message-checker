import mongoose from "mongoose";

export const DEFAULT_ADMIN_EMAIL = "ahsantariq22211@gmail.com";

const CounterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number },
});

const Counter =
  mongoose.models.Counter || mongoose.model("Counter", CounterSchema);

const UserSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: 1,
      maxlength: 80,
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: false,
    },
    passwordHash: {
      type: String,
      required: false,
    },
    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },
    provider: {
      type: String,
      enum: ["credentials", "google"],
      default: "credentials",
    },
    image: {
      type: String,
      required: false,
    },
    preferences: {
      autoSave: {
        type: Boolean,
        default: true,
      },
      language: {
        type: String,
        enum: ["en", "roman-urdu"],
        default: "en",
      },
      theme: {
        type: String,
        enum: ["light", "dark"],
        default: "light",
      },
    },
  },
  {
    timestamps: true,
  }
);

const User = mongoose.models.User || mongoose.model("User", UserSchema);

export function getAdminEmail() {
  return (process.env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL).trim().toLowerCase();
}

export function isAdminEmail(email) {
  if (!email) return false;
  const adminEmail = getAdminEmail();
  const normalized = email.trim().toLowerCase();
  const allowed = adminEmail
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(normalized);
}

export async function generateNextUserId() {
  try {
    for (let attempt = 0; attempt < 10; attempt++) {
      const counter = await Counter.findOneAndUpdate(
        { _id: "fraudradar_user_id" },
        { $inc: { seq: 1 } },
        { returnDocument: "after", upsert: true }
      );
      const seqVal = typeof counter?.seq === "number" ? counter.seq : 1;
      const num = seqVal < 1001 ? 1000 + seqVal : seqVal;
      const candidate = `FR-${num}`;
      const exists = await User.exists({ userId: candidate });
      if (!exists) {
        return candidate;
      }
    }
  } catch (err) {
    console.error("[FraudRadar User] generateNextUserId counter fallback:", err);
  }
  return `FR-${Date.now().toString().slice(-6)}`;
}

export default User;
