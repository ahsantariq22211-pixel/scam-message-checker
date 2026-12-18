import { getServerSession } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import User, { generateNextUserId, isAdminEmail } from "@/models/User";

const providers = [
  CredentialsProvider({
    name: "Email & Password",
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Password", type: "password" },
    },
    async authorize(credentials) {
      const email = credentials?.email?.trim().toLowerCase();
      const password = credentials?.password;

      if (!email || !password) {
        throw new Error("Please enter both email and password");
      }

      await connectDB();

      const user = await User.findOne({ email });
      if (!user) {
        throw new Error("Invalid email or password");
      }

      const storedHash = user.password || user.passwordHash;
      if (!storedHash) {
        throw new Error(
          "This account uses Google Sign-In. Please click Continue with Google."
        );
      }

      const isValid = await bcrypt.compare(password, storedHash);
      if (!isValid) {
        throw new Error("Invalid email or password");
      }

      let changed = false;
      if (!user.userId) {
        user.userId = await generateNextUserId();
        changed = true;
      }
      if (isAdminEmail(user.email) && user.role !== "admin") {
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
        role: user.role,
        image: user.image || null,
      };
    },
  }),
  GoogleProvider({
    clientId: process.env.GOOGLE_CLIENT_ID || "missing-google-client-id",
    clientSecret:
      process.env.GOOGLE_CLIENT_SECRET || "missing-google-client-secret",
  }),
];

export const authOptions = {
  secret:
    process.env.NEXTAUTH_SECRET ||
    process.env.AUTH_SECRET ||
    "fraudradar_dev_fallback_secret_change_me",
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
        const email = user?.email?.trim().toLowerCase();
        if (!email) return false;

        await connectDB();

        let dbUser = await User.findOne({ email });
        const shouldBeAdmin = isAdminEmail(email);

        if (!dbUser) {
          const publicId = await generateNextUserId();
          dbUser = await User.create({
            userId: publicId,
            name: user.name?.trim() || email.split("@")[0],
            email,
            role: shouldBeAdmin ? "admin" : "user",
            provider: "google",
            image: user.image || undefined,
          });
        } else {
          let dirty = false;
          if (!dbUser.userId) {
            dbUser.userId = await generateNextUserId();
            dirty = true;
          }
          if (shouldBeAdmin && dbUser.role !== "admin") {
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
        user.role = dbUser.role;
      }
      return true;
    },

    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.userId = user.userId;
        token.role = user.role || "user";
        token.name = user.name;
        token.email = user.email;
      }

      if (trigger === "update" && session?.name) {
        token.name = session.name;
      }

      if (token.email && (!token.id || !token.userId || !token.role)) {
        try {
          await connectDB();
          const dbUser = await User.findOne({
            email: token.email.toLowerCase(),
          });
          if (dbUser) {
            let dirty = false;
            if (!dbUser.userId) {
              dbUser.userId = await generateNextUserId();
              dirty = true;
            }
            if (isAdminEmail(dbUser.email) && dbUser.role !== "admin") {
              dbUser.role = "admin";
              dirty = true;
            }
            if (dirty) await dbUser.save();

            token.id = dbUser._id.toString();
            token.userId = dbUser.userId;
            token.role = dbUser.role;
            token.name = dbUser.name;
          }
        } catch (err) {
          console.error("JWT user sync error:", err);
        }
      } else if (token.email && isAdminEmail(token.email)) {
        token.role = "admin";
      }

      return token;
    },

    async session({ session, token }) {
      if (session?.user) {
        session.user.id = token.id;
        session.user.userId = token.userId;
        session.user.role = token.role || "user";
        session.user.name = token.name || session.user.name;
        session.user.email = token.email || session.user.email;
      }
      return session;
    },
  },
};

export function getAuthSession() {
  return getServerSession(authOptions);
}
