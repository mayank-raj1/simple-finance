import { NextResponse } from "next/server";
import { writeLogEvent } from "@/lib/services/server/loggingService";

export const runtime = "nodejs";

export async function POST() {
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const testId = `server-log-test-${Date.now()}`;

  await writeLogEvent({
    severity: "info",
    source: "system",
    event: "system.server_log_test",
    message: "Server log test endpoint wrote this event.",
    operation: "/api/debug/log-test",
    metadata: {
      testId,
      triggeredBy: "debug endpoint",
    },
  });

  return NextResponse.json({
    accepted: true,
    collection: "eventLogs",
    event: "system.server_log_test",
    testId,
  });
}
