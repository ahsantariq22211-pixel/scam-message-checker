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
    ["ENODATA", "EREFUSED", "ESERVFAIL", "ECONNREFUSED", "ETIMEOUT"].includes(code)
  );
}

async function connectWithDnsFallback(mongoUri) {
  const options = {
    bufferCommands: false,
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 10000,
  };

  try {
    return await mongoose.connect(mongoUri, options);
  } catch (error) {
    if (mongoUri.startsWith("mongodb+srv://") && isSrvDnsError(error)) {
      dns.setServers(["8.8.8.8", "1.1.1.1"]);
      return await mongoose.connect(mongoUri, options);
    }
    throw error;
  }
}

export async function connectDB() {
  const mongoUri = process.env.MONGODB_URI?.trim();

  if (!mongoUri) {
    throw new Error("Please define the MONGODB_URI environment variable in .env.local");
  }

  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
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
    throw error;
  }

  return cached.conn;
}

export default connectDB;
