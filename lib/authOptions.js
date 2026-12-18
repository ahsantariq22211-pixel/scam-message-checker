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

function sanitizeDisplayName(rawName, email) {
  const fallback = (email || "user").split("@")[0] || "User";
  const cleaned = (rawName || fallback).trim().slice(0, 80);
  if (cleaned.length >= 2) return cleaned;
  return `${cleaned || "FR"} User`;
}

async function upsertGoogleUser(user) {
  const email = (user?.email || "").trim().toLowerCase();
  const isAdmin = matchesAdmin(email);
  const safeName = sanitizeDisplayName(user?.name, email);

  await connectDB();

  let dbUser = await User.findOne({ email });

  if (!dbUser) {
    const publicId = await generateNextUserId();
    try {
      dbUser = await User.create({
        userId: publicId,
        name: safeName,
        email,
        role: isAdmin ? "admin" : "user",
        provider: "google",
        image: user?.image || undefined,
      });
    } catch (createErr) {
      if (createErr?.code === 11000) {
        // Handle race condition or duplicate userId cleanly
        const existingByEmail = await User.findOne({ email });
        if (existingByEmail) {
          dbUser = existingByEmail;
        } else {
          const fallbackId = `FR-${Date.now().toString().slice(-6)}${Math.floor(Math.random() * 90 + 10)}`;
          dbUser = await User.create({
            userId: fallbackId,
            name: safeName,
            email,
            role: isAdmin ? "admin" : "user",
            provider: "google",
            image: user?.image || undefined,
          });
        }
      } else {
        throw createErr;
      }
    }
  } else {
    const updates = {};
    if (!dbUser.userId) {
      updates.userId = await generateNextUserId();
    }
    if (isAdmin && dbUser.role !== "admin") {
      updates.role = "admin";
    }
    if (user?.image && dbUser.image !== user.image) {
      updates.image = user.image;
    }
    if (!dbUser.name) {
      updates.name = safeName;
    }
    if (Object.keys(updates).length > 0) {
      await User.updateOne({ _id: dbUser._id }, { $set: updates });
      dbUser = await User.findById(dbUser._id);
    }
  }

  return dbUser;
}

if (process.env.NODE_ENV === "production") {
  if (!getAuthSecret()) {
    console.error(
      "[FraudRadar Auth] CRITICAL: NEXTAUTH_SECRET is missing in production environment variables."
    );
  }
  if (!process.env.NEXTAUTH_URL) {
    console.warn(
      "[FraudRadar Auth] WARNING: NEXTAUTH_URL is not set. Set NEXTAUTH_URL=https://scam-message-checker-eight.vercel.app in Vercel Production settings."
    );
  }
}

const isProductionHttps =
  (process.env.NEXTAUTH_URL || "").startsWith("https://") ||
  process.env.VERCEL === "1";

const cookiePrefix = isProductionHttps ? "__Secure-" : "";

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

      const updates = {};
      if (!user.userId) {
        updates.userId = await generateNextUserId();
      }
      if (matchesAdmin(user.email) && user.role !== "admin") {
        updates.role = "admin";
      }
      if (Object.keys(updates).length > 0) {
        await User.updateOne({ _id: user._id }, { $set: updates });
      }

      const finalUserId = updates.userId || user.userId;
      const finalRole = matchesAdmin(user.email)
        ? "admin"
        : updates.role || user.role || "user";

      return {
        id: user._id.toString(),
        userId: finalUserId,
        name: user.name,
        email: user.email,
        role: finalRole,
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
      allowDangerousEmailAccountLinking: true,
      authorization: {
        params: {
          prompt: "select_account",
        },
      },
    })
  );
}

export const authOptions = {
  secret: getAuthSecret() || undefined,
  trustHost: true,
  useSecureCookies: isProductionHttps,
  cookies: {
    sessionToken: {
      name: `${cookiePrefix}next-auth.session-token`,
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: isProductionHttps,
      },
    },
    callbackUrl: {
      name: `${cookiePrefix}next-auth.callback-url`,
      options: {
        sameSite: "lax",
        path: "/",
        secure: isProductionHttps,
      },
    },
    csrfToken: {
      name: `${isProductionHttps ? "__Host-" : ""}next-auth.csrf-token`,
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: isProductionHttps,
      },
    },
    pkceCodeVerifier: {
      name: `${cookiePrefix}next-auth.pkce.code_verifier`,
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: isProductionHttps,
        maxAge: 60 * 15,
      },
    },
    state: {
      name: `${cookiePrefix}next-auth.state`,
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: isProductionHttps,
        maxAge: 60 * 15,
      },
    },
  },
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 24 * 7,
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  providers,
  callbacks: {
    async signIn({ user, account }) {
      if (account?.provider === "google") {
        const email = (user?.email || "").trim().toLowerCase();
        if (!email) {
          console.error("[FraudRadar Auth] Google profile returned no email.");
          return true;
        }

        const isAdmin = matchesAdmin(email);

        try {
          const dbUser = await upsertGoogleUser(user);
          if (dbUser) {
            user.id = dbUser._id.toString();
            user.userId = dbUser.userId;
            user.name = dbUser.name;
            user.email = dbUser.email;
            user.role = isAdmin ? "admin" : dbUser.role || "user";
            user.provider = dbUser.provider || "google";
          }
        } catch (error) {
          console.error(
            "[FraudRadar Auth] Google signIn MongoDB sync error (allowing login with fallback role):",
            error?.message || error
          );
          user.email = email;
          user.role = isAdmin ? "admin" : "user";
          user.provider = "google";
        }
      }
      return true;
    },

    async jwt({ token, user, account, trigger, session }) {
      if (user) {
        const normalizedEmail = (user.email || "").trim().toLowerCase();
        token.id = user.id || token.id || null;
        token.userId = user.userId || token.userId || null;
        token.role =
          user.role === "admin" || matchesAdmin(normalizedEmail)
            ? "admin"
            : "user";
        token.name = user.name || token.name;
        token.email = normalizedEmail || token.email;
        token.provider =
          user.provider || account?.provider || token.provider || "credentials";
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

        if (!token.id || !token.userId) {
          try {
            await connectDB();
            let dbUser = await User.findOne({ email: normalizedEmail });
            if (!dbUser && token.provider === "google") {
              dbUser = await upsertGoogleUser({
                email: normalizedEmail,
                name: token.name,
                image: token.picture,
              });
            }
            if (dbUser) {
              const updates = {};
              if (!dbUser.userId) {
                updates.userId = await generateNextUserId();
              }
              if (matchesAdmin(dbUser.email) && dbUser.role !== "admin") {
                updates.role = "admin";
              }
              if (Object.keys(updates).length > 0) {
                await User.updateOne({ _id: dbUser._id }, { $set: updates });
              }

              token.id = dbUser._id.toString();
              token.userId = updates.userId || dbUser.userId;
              token.role = matchesAdmin(dbUser.email)
                ? "admin"
                : updates.role || dbUser.role || "user";
              token.name = dbUser.name;
              token.provider = dbUser.provider || token.provider || "credentials";
            }
          } catch (err) {
            console.error(
              "[FraudRadar Auth] JWT user sync error:",
              err?.message || err
            );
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
