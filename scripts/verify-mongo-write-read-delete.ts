import { randomUUID } from "node:crypto";
import { config as loadEnv } from "dotenv";
import mongoose, { InferSchemaType, Model, Schema } from "mongoose";
import { connectDB, disconnectDB, getDbState } from "../src/config/db";

type StepResult = "PASS" | "FAIL" | "SKIP";

type Step = {
  name: "connect" | "write" | "read" | "delete";
  status: StepResult;
  detail: string;
};

const TEMP_COLLECTION = "__db_write_read_delete_verification_temp";

const verificationSchema = new Schema(
  {
    marker: { type: String, required: true, index: true },
    title: { type: String, required: true },
    note: { type: String, required: true },
    createdByScript: { type: String, required: true },
    nonce: { type: String, required: true },
    createdAt: { type: Date, required: true },
  },
  {
    collection: TEMP_COLLECTION,
    versionKey: false,
    strict: true,
  }
);

type VerificationDoc = InferSchemaType<typeof verificationSchema>;

function getVerificationModel(): Model<VerificationDoc> {
  return (
    (mongoose.models.DbWriteReadDeleteVerification as Model<VerificationDoc>) ||
    mongoose.model<VerificationDoc>("DbWriteReadDeleteVerification", verificationSchema)
  );
}

const steps: Step[] = [];

function record(name: Step["name"], status: StepResult, detail: string) {
  steps.push({ name, status, detail });
  const icon = status === "PASS" ? "[PASS]" : status === "FAIL" ? "[FAIL]" : "[SKIP]";
  console.log(`${icon} ${name}: ${detail}`);
}

async function main() {
  // Load server env (uses existing MONGODB_URI/credentials; no hardcoding).
  loadEnv();

  const tempToken = randomUUID();
  const now = new Date();
  let createdId: string | null = null;
  let hadFailure = false;

  try {
    console.log("MongoDB write/read/delete verification (temporary document)");
    console.log(`Dedicated temp collection: ${TEMP_COLLECTION}`);
    console.log(`Temp marker: ${tempToken}`);

    // 0) CONNECT (uses existing DB connection config)
    try {
      await connectDB();
      const state = getDbState();
      if (!state.configured) {
        record("connect", "FAIL", "MONGODB_URI is not configured in environment (.env).");
        record("write", "SKIP", "Skipped because connection is not configured.");
        record("read", "SKIP", "Skipped because connection is not configured.");
        record("delete", "SKIP", "Skipped because connection is not configured.");
        hadFailure = true;
        return;
      }
      if (!state.connected) {
        record(
          "connect",
          "FAIL",
          `Database not connected (state=${state.state}, readyState=${state.readyState}).`
        );
        record("write", "SKIP", "Skipped because database is not connected.");
        record("read", "SKIP", "Skipped because database is not connected.");
        record("delete", "SKIP", "Skipped because database is not connected.");
        hadFailure = true;
        return;
      }
      record(
        "connect",
        "PASS",
        `Connected (state=${state.state}, host=${state.host ?? "unknown"}, db=${state.name ?? "unknown"}).`
      );
    } catch (error) {
      hadFailure = true;
      record("connect", "FAIL", formatError(error));
      record("write", "SKIP", "Skipped because connection failed.");
      record("read", "SKIP", "Skipped because connection failed.");
      record("delete", "SKIP", "Skipped because connection failed.");
      return;
    }

    // 0b) ROLE CHECK (must run before test write)
    try {
      const admin = mongoose.connection.db?.admin();
      if (!admin) {
        throw new Error("Mongoose connection db/admin handle is not available.");
      }
      const hello = await admin.command({ hello: 1 });
      const helloFields = {
        isWritablePrimary: (hello as Record<string, unknown>).isWritablePrimary,
        secondary: (hello as Record<string, unknown>).secondary,
        primary: (hello as Record<string, unknown>).primary,
        me: (hello as Record<string, unknown>).me,
        hosts: (hello as Record<string, unknown>).hosts,
      };
      console.log("HELLO_FIELDS_JSON=" + JSON.stringify(helloFields));
      console.log("HELLO_EXACT_JSON=" + JSON.stringify(hello));
      const isPrimary = helloFields.isWritablePrimary === true;
      console.log(`[info] connected node is primary/writable: ${isPrimary ? "YES" : "NO"}`);
    } catch (error) {
      hadFailure = true;
      console.error(`[FAIL] hello: ${formatError(error)}`);
      record("write", "SKIP", "Skipped because hello command failed.");
      record("read", "SKIP", "Skipped because hello command failed.");
      record("delete", "SKIP", "Skipped because hello command failed.");
      return;
    }

    const VerificationModel = getVerificationModel();

    // 1) WRITE
    try {
      const doc = await VerificationModel.create({
        marker: tempToken,
        title: `[TEMP-DB-VERIFY] ${tempToken}`,
        note: "Temporary MongoDB verification document. Created and deleted by scripts/verify-mongo-write-read-delete.ts.",
        createdByScript: "socialserve-server/scripts/verify-mongo-write-read-delete.ts",
        nonce: randomUUID(),
        createdAt: now,
      });
      createdId = String(doc._id);
      record("write", "PASS", `Inserted temporary document _id=${createdId} in ${TEMP_COLLECTION}.`);
    } catch (error) {
      hadFailure = true;
      record("write", "FAIL", formatError(error));
      record("read", "SKIP", "Skipped because write failed.");
      record("delete", "SKIP", "Skipped because no verified document was created.");
      return;
    }

    // 2) READ (verify contents)
    try {
      const found = await VerificationModel.findOne({ _id: createdId, marker: tempToken }).lean();
      if (!found) {
        hadFailure = true;
        record("read", "FAIL", `Document _id=${createdId} was not found after write.`);
      } else {
        const mismatches: string[] = [];
        if (found.marker !== tempToken) mismatches.push("marker mismatch");
        if (found.title !== `[TEMP-DB-VERIFY] ${tempToken}`) mismatches.push("title mismatch");
        if (found.createdByScript !== "socialserve-server/scripts/verify-mongo-write-read-delete.ts") {
          mismatches.push("createdByScript mismatch");
        }
        if (!(found.createdAt instanceof Date) || Number.isNaN(found.createdAt.getTime())) {
          mismatches.push("createdAt missing/invalid");
        }

        if (mismatches.length > 0) {
          hadFailure = true;
          record("read", "FAIL", `Document found but content mismatch: ${mismatches.join("; ")}`);
        } else {
          record("read", "PASS", `Read back document _id=${createdId} and verified key fields.`);
        }
      }
    } catch (error) {
      hadFailure = true;
      record("read", "FAIL", formatError(error));
    }

    // 3) DELETE (cleanup)
    try {
      if (!createdId) {
        hadFailure = true;
        record("delete", "FAIL", "No document id available for deletion.");
      } else {
        const deleted = await VerificationModel.findOneAndDelete({ _id: createdId, marker: tempToken }).lean();
        if (!deleted) {
          hadFailure = true;
          record("delete", "FAIL", `Document _id=${createdId} was not deleted (not found).`);
        } else {
          const stillThere = await VerificationModel.exists({ _id: createdId });
          if (stillThere) {
            hadFailure = true;
            record("delete", "FAIL", `Delete command returned a document but _id=${createdId} still exists.`);
          } else {
            record("delete", "PASS", `Deleted temporary document _id=${createdId} and confirmed removal.`);
          }
        }
      }
    } catch (error) {
      hadFailure = true;
      record("delete", "FAIL", formatError(error));
    }
  } finally {
    try {
      await disconnectDB();
      console.log("[cleanup] Disconnected from MongoDB.");
    } catch (error) {
      hadFailure = true;
      console.error(`[cleanup] FAIL disconnect: ${formatError(error)}`);
    }

    const summary = {
      connect: steps.find((s) => s.name === "connect")?.status ?? "SKIP",
      write: steps.find((s) => s.name === "write")?.status ?? "SKIP",
      read: steps.find((s) => s.name === "read")?.status ?? "SKIP",
      delete: steps.find((s) => s.name === "delete")?.status ?? "SKIP",
    };
    console.log("SUMMARY_JSON=" + JSON.stringify(summary));

    if (hadFailure || Object.values(summary).some((s) => s !== "PASS")) {
      process.exitCode = 1;
    }
  }
}

function formatError(error: unknown): string {
  if (error instanceof Error) {
    const anyErr = error as Error & { code?: unknown; reason?: unknown; errors?: unknown };
    const parts = [`${error.name}: ${error.message}`];
    if (anyErr.code !== undefined) parts.push(`code=${String(anyErr.code)}`);
    if (anyErr.reason !== undefined) parts.push(`reason=${String(anyErr.reason)}`);
    return parts.join(" | ");
  }
  return String(error);
}

void main();
