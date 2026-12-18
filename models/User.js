import mongoose from "mongoose";

const CounterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 1000 },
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
      minlength: 2,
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

export function isAdminEmail(email) {
  if (!email) return false;
  const adminEnv = (process.env.ADMIN_EMAIL || "").trim();
  if (!adminEnv) return false;
  const normalized = email.trim().toLowerCase();
  const allowed = adminEnv
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(normalized);
}

export async function generateNextUserId() {
  for (let attempt = 0; attempt < 10; attempt++) {
    const counter = await Counter.findOneAndUpdate(
      { _id: "fraudradar_user_id" },
      { $inc: { seq: 1 } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    const num = counter.seq < 1001 ? 1000 + counter.seq : counter.seq;
    const candidate = `FR-${num}`;
    const exists = await User.exists({ userId: candidate });
    if (!exists) {
      return candidate;
    }
  }
  return `FR-${Date.now().toString().slice(-6)}`;
}

export default User;
