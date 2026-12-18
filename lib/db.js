import dns from "dns";
import mongoose from "mongoose";

let cached = globalThis._mongooseCache;

if (!cached) {
  cached = globalThis._mongooseCache = { conn: null, promise: null };
}

function isSrvDnsError(error) {
  const msg = error?.message || "";
  const code = error?.code || "";
  return (
    msg.includes("querySrv") ||
    ["ENODATA", "EREFUSED", "ESERVFAIL", "ECONNREFUSED", "ETIMEOUT"].includes(
      code
    )
  );
}

function validateMongoUri(uri) {
  if (!uri) {
    console.error(
      "[FraudRadar DB] Missing MONGODB_URI environment variable."
    );
    throw new Error(
      "Database is not configured. Please set MONGODB_URI in environment variables."
    );
  }
  if (
    !uri.startsWith("mongodb://") &&
    !uri.startsWith("mongodb+srv://")
  ) {
    console.error(
      "[FraudRadar DB] Invalid MONGODB_URI scheme. Expected mongodb:// or mongodb+srv://"
    );
    throw new Error(
      "MONGODB_URI is malformed. It must start with mongodb:// or mongodb+srv://."
    );
  }
  if (uri.includes("<username>") || uri.includes("<password>")) {
    console.error(
      "[FraudRadar DB] MONGODB_URI still contains placeholder credentials."
    );
    throw new Error(
      "MONGODB_URI still contains placeholder values. Replace <username> and <password> with real credentials."
    );
  }
}

async function connectWithDnsFallback(mongoUri) {
  const options = {
    bufferCommands: false,
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
    socketTimeoutMS: 20000,
  };

  try {
    return await mongoose.connect(mongoUri, options);
  } catch (error) {
    if (mongoUri.startsWith("mongodb+srv://") && isSrvDnsError(error)) {
      console.warn(
        "[FraudRadar DB] Local DNS failed SRV lookup; retrying with public DNS (8.8.8.8, 1.1.1.1)."
      );
      try {
        dns.setServers(["8.8.8.8", "1.1.1.1"]);
      } catch (dnsErr) {
        console.warn("[FraudRadar DB] dns.setServers failed:", dnsErr);
      }
      return await mongoose.connect(mongoUri, options);
    }
    throw error;
  }
}

export async function connectDB() {
  const mongoUri = (process.env.MONGODB_URI || "").trim();
  validateMongoUri(mongoUri);

  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  if (cached.conn && mongoose.connection.readyState !== 1) {
    cached.conn = null;
    cached.promise = null;
  }

  if (!cached.promise) {
    cached.promise = connectWithDnsFallback(mongoUri).then(
      (mongooseInstance) => mongooseInstance
    );
  }

  try {
    cached.conn = await cached.promise;
  } catch (error) {
    cached.promise = null;
    cached.conn = null;
    console.error("[FraudRadar DB] MongoDB connection failed:", error?.message || error);
    throw error;
  }

  return cached.conn;
}

export default connectDB;
