import { getServerSession } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import User, {
  generateNextUserId,
  getAdminEmail,
  isAdminEmail,
} from "@/models/User";

export function getAuthSecret() {
  return (process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET || "").trim();
}

function matchesAdmin(email) {
  if (!email) return false;
  const adminEmail = getAdminEmail();
  const normalized = email.trim().toLowerCase();
  return normalized === adminEmail || isAdminEmail(normalized);
}

if (process.env.NODE_ENV === "production") {
  if (!getAuthSecret()) {
    console.error(
      "[FraudRadar Auth] CRITICAL: NEXTAUTH_SECRET is missing in production environment variables."
    );
  }
  if (!process.env.NEXTAUTH_URL && !process.env.VERCEL_URL) {
    console.warn(
      "[FraudRadar Auth] WARNING: NEXTAUTH_URL is not set. Set NEXTAUTH_URL to your Vercel production URL."
    );
  }
}

const providers = [
  CredentialsProvider({
    name: "Email & Password",
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Password", type: "password" },
    },
    async authorize(credentials) {
      const email = (credentials?.email || "").trim().toLowerCase();
      const password = credentials?.password || "";

      if (!email || !password) {
        throw new Error("Please enter both email and password.");
      }

      await connectDB();

      const user = await User.findOne({ email });
      if (!user) {
        throw new Error("No account found with this email address.");
      }

      const storedHash = user.password || user.passwordHash;
      if (!storedHash) {
        throw new Error(
          "This email is registered with Google. Please click Continue with Google."
        );
      }

      const isValid = await bcrypt.compare(password, storedHash);
      if (!isValid) {
        throw new Error("Incorrect password. Please try again.");
      }

      let changed = false;
      if (!user.userId) {
        user.userId = await generateNextUserId();
        changed = true;
      }
      if (matchesAdmin(user.email) && user.role !== "admin") {
        user.role = "admin";
        changed = true;
      }
      if (changed) {
        await user.save();
      }

      return {
        id: user._id.toString(),
        userId: user.userId,
        name: user.name,
        email: user.email,
        role: matchesAdmin(user.email) ? "admin" : user.role || "user",
        provider: user.provider || "credentials",
        image: user.image || null,
      };
    },
  }),
];

const googleClientId = (process.env.GOOGLE_CLIENT_ID || "").trim();
const googleClientSecret = (process.env.GOOGLE_CLIENT_SECRET || "").trim();

if (googleClientId && googleClientSecret) {
  providers.push(
    GoogleProvider({
      clientId: googleClientId,
      clientSecret: googleClientSecret,
    })
  );
}

export const authOptions = {
  secret: getAuthSecret() || undefined,
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 24 * 7,
  },
  pages: {
    signIn: "/login",
  },
  providers,
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider === "google") {
        const email = (user?.email || "").trim().toLowerCase();
        if (!email) return false;

        try {
          await connectDB();

          let dbUser = await User.findOne({ email });
          const isAdmin = matchesAdmin(email);

          if (!dbUser) {
            const publicId = await generateNextUserId();
            dbUser = await User.create({
              userId: publicId,
              name: user.name?.trim() || email.split("@")[0],
              email,
              role: isAdmin ? "admin" : "user",
              provider: "google",
              image: user.image || undefined,
            });
          } else {
            let dirty = false;
            if (!dbUser.userId) {
              dbUser.userId = await generateNextUserId();
              dirty = true;
            }
            if (isAdmin && dbUser.role !== "admin") {
              dbUser.role = "admin";
              dirty = true;
            }
            if (user.image && dbUser.image !== user.image) {
              dbUser.image = user.image;
              dirty = true;
            }
            if (dirty) {
              await dbUser.save();
            }
          }

          user.id = dbUser._id.toString();
          user.userId = dbUser.userId;
          user.role = isAdmin ? "admin" : dbUser.role || "user";
          user.provider = dbUser.provider;
        } catch (error) {
          console.error("[FraudRadar Auth] Google signIn DB error:", error);
          return false;
        }
      }
      return true;
    },

    async jwt({ token, user, trigger, session }) {
      if (user) {
        const normalizedEmail = (user.email || "").trim().toLowerCase();
        token.id = user.id;
        token.userId = user.userId;
        token.role =
          user.role === "admin" || matchesAdmin(normalizedEmail)
            ? "admin"
            : "user";
        token.name = user.name;
        token.email = normalizedEmail;
        token.provider = user.provider || "credentials";
      }

      if (trigger === "update" && session?.name) {
        token.name = session.name;
      }

      if (token.email) {
        const normalizedEmail = token.email.trim().toLowerCase();
        token.email = normalizedEmail;

        if (matchesAdmin(normalizedEmail)) {
          token.role = "admin";
        }

        if (!token.id || !token.userId || !token.role) {
          try {
            await connectDB();
            const dbUser = await User.findOne({ email: normalizedEmail });
            if (dbUser) {
              let dirty = false;
              if (!dbUser.userId) {
                dbUser.userId = await generateNextUserId();
                dirty = true;
              }
              if (matchesAdmin(dbUser.email) && dbUser.role !== "admin") {
                dbUser.role = "admin";
                dirty = true;
              }
              if (dirty) await dbUser.save();

              token.id = dbUser._id.toString();
              token.userId = dbUser.userId;
              token.role = matchesAdmin(dbUser.email)
                ? "admin"
                : dbUser.role || "user";
              token.name = dbUser.name;
              token.provider = dbUser.provider || "credentials";
            }
          } catch (err) {
            console.error("[FraudRadar Auth] JWT user sync error:", err);
          }
        }
      }

      return token;
    },

    async session({ session, token }) {
      if (session?.user) {
        const normalizedEmail = (
          token.email ||
          session.user.email ||
          ""
        )
          .trim()
          .toLowerCase();
        session.user.id = token.id || null;
        session.user.userId = token.userId || null;
        session.user.role =
          token.role === "admin" || matchesAdmin(normalizedEmail)
            ? "admin"
            : "user";
        session.user.name = token.name || session.user.name;
        session.user.email = normalizedEmail;
        session.user.provider = token.provider || "credentials";
      }
      return session;
    },
  },
};

export async function getAuthSession() {
  try {
    if (!getAuthSecret()) {
      console.error(
        "[FraudRadar Auth] Cannot read session because NEXTAUTH_SECRET is missing."
      );
      return null;
    }
    return await getServerSession(authOptions);
  } catch (error) {
    console.error("[FraudRadar Auth] getAuthSession failed:", error);
    return null;
  }
}

export function isSessionAdmin(session) {
  return Boolean(
    session?.user?.email &&
      (session.user.role === "admin" || matchesAdmin(session.user.email))
  );
}
