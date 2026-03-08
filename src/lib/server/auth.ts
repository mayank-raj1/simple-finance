import "server-only";

import type { NextRequest } from "next/server";
import { adminAuth } from "@/lib/firebase/admin";

export class RequestAuthError extends Error {
  readonly status: number;

  constructor(message: string, status: number = 401) {
    super(message);
    this.name = "RequestAuthError";
    this.status = status;
  }
}

function logAuthFailure(reason: "missing_header" | "invalid_header" | "verify_failed", error: unknown) {
  const errorCode =
    typeof (error as { code?: unknown } | null | undefined)?.code === "string"
      ? ((error as unknown as { code: string }).code)
      : undefined;
  const details =
    error instanceof Error
      ? {
          name: error.name,
          message: error.message,
          ...(errorCode ? { code: errorCode } : {}),
        }
      : { message: "Unknown auth failure." };

  console.warn("Request authentication failed.", {
    reason,
    ...details,
  });
}

function getBearerToken(request: NextRequest): string {
  const header = request.headers.get("authorization");
  if (!header) {
    throw new RequestAuthError("Missing Authorization header.");
  }

  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token) {
    throw new RequestAuthError("Invalid Authorization header.");
  }

  return token;
}

export async function requireAuthenticatedUser(request: NextRequest): Promise<{ userId: string }> {
  let token: string;

  try {
    token = getBearerToken(request);
  } catch (error) {
    if (error instanceof RequestAuthError) {
      logAuthFailure(
        error.message === "Missing Authorization header." ? "missing_header" : "invalid_header",
        error
      );
    }
    throw error;
  }

  try {
    const decoded = await adminAuth().verifyIdToken(token);
    return { userId: decoded.uid };
  } catch (error) {
    logAuthFailure("verify_failed", error);
    throw new RequestAuthError("Invalid or expired auth token.");
  }
}
