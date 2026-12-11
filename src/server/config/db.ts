import mongoose from "mongoose";
import { env } from "./env";
import { Student } from "../models/student.model";

const redactMongoUri = (value: string): string =>
  value.replace(/(mongodb(?:\+srv)?:\/\/)[^@\s/]+@/gi, "$1[REDACTED]@");

const connectionErrorDetails = (error: unknown): string => {
  const message = error instanceof Error ? error.message : String(error);
  const reason =
    error && typeof error === "object"
      ? (error as { reason?: { servers?: unknown } }).reason
      : undefined;
  const servers = reason?.servers;
  const serverErrors =
    servers instanceof Map
      ? Array.from(servers.values())
          .map((server) =>
            server && typeof server === "object"
              ? (server as { error?: unknown }).error
              : undefined,
          )
          .filter((serverError): serverError is Error => serverError instanceof Error)
          .map((serverError) => serverError.message)
      : [];
  const details = Array.from(new Set([message, ...serverErrors])).join(" | ");

  const uriRedactedDetails = env.MONGODB_URI
    ? details
        .split(env.MONGODB_URI)
        .join(redactMongoUri(env.MONGODB_URI))
    : details;

  return redactMongoUri(uriRedactedDetails);
};

const connectionErrorHint = (error: unknown, details: string): string => {
  const code =
    error && typeof error === "object" && "code" in error
      ? String(error.code)
      : "";
  const diagnostic = `${code} ${details}`.toLowerCase();
  const base =
    "Check MONGODB_URI, network access, and that the DB host is reachable.";

  if (diagnostic.includes("econnrefused"))
    return `${base} The host refused the connection; verify its port and firewall.`;
  if (/etimedout|timed out|timeout/.test(diagnostic))
    return `${base} The connection timed out; verify firewall rules and Atlas network access.`;
  if (/enotfound|eai_again|dns/.test(diagnostic))
    return `${base} The database hostname could not be resolved; verify the hostname and DNS.`;
  if (/authentication failed|auth failed|code\s*:?\s*18/.test(diagnostic))
    return `${base} Authentication failed; verify the username, password, and authentication database.`;

  return base;
};

export const connectDB = async (
  options: { maintenance?: boolean } = {},
): Promise<typeof mongoose> => {
  let conn: typeof mongoose;
  try {
    conn = await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
      ...(options.maintenance === false
        ? { autoIndex: false, autoCreate: false }
        : {}),
    });
  } catch (error) {
    // Never silently switch databases: an outage must not send school data to
    // an unrelated local instance. Driver errors can contain connection details.
    const details = connectionErrorDetails(error);
    console.error(
      `[Database] Connection unavailable: ${details}`,
    );
    console.error(
      `[Database] Hint: ${connectionErrorHint(error, details)}`,
    );
    throw new Error("Configured database connection unavailable.");
  }


  if (options.maintenance !== false)
    try {
      const studentIndexes = await Student.collection.indexes();
      const legacyRollIndex = studentIndexes.find(
        (index: any) => index.name === "schoolId_1_classId_1_rollNumber_1",
      );
      if (legacyRollIndex)
        await Student.collection.dropIndex(legacyRollIndex.name!);
      await Student.collection.createIndex(
        {
          schoolId: 1,
          academicSessionId: 1,
          classId: 1,
          sectionId: 1,
          rollNumber: 1,
        },
        { unique: true, name: "school_session_class_section_roll_unique" },
      );
    } catch (indexErr) {
      console.warn("[Database] Index setup could not be completed.");
    }

  console.log(
    `[Database] MongoDB Connected: ${conn.connection.host} (${conn.connection.name})`,
  );
  return conn;
};
