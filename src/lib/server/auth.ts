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
  const token = getBearerToken(request);

  try {
    const decoded = await adminAuth().verifyIdToken(token);
    return { userId: decoded.uid };
  } catch {
    throw new RequestAuthError("Invalid or expired auth token.");
  }
}
