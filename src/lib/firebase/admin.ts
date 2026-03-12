import "server-only";

import { App, cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

let adminApp: App | null = null;

function getRequiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not configured.`);
  }
  return value;
}

function stripWrappingQuotes(value: string): string {
  let current = value.trim().replace(/^\uFEFF/, "");

  // Some env files end up double-wrapped (e.g. \"\"...\"\"), so unwrap repeatedly.
  for (let i = 0; i < 5; i += 1) {
    current = current.replace(/[;,]\s*$/, "").trim();

    if (
      (current.startsWith('\\"') && current.endsWith('\\"')) ||
      (current.startsWith("\\'") && current.endsWith("\\'"))
    ) {
      current = current.slice(2, -2).trim();
      continue;
    }
    if (
      (current.startsWith('"') && current.endsWith('"')) ||
      (current.startsWith("'") && current.endsWith("'"))
    ) {
      current = current.slice(1, -1).trim();
      continue;
    }
    break;
  }

  return current;
}

function normalizePrivateKey(rawValue: string): string {
  const value = stripWrappingQuotes(rawValue)
    .replace(/\\\\n/g, "\n")
    .replace(/\\n/g, "\n")
    .replace(/\r\n/g, "\n")
    .replace(/\uFEFF/g, "");

  const pemMatch = value.match(
    /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]+-----END [A-Z ]*PRIVATE KEY-----/
  );
  if (pemMatch?.[0]) {
    return `${pemMatch[0].trim()}\n`;
  }

  try {
    const decoded = Buffer.from(value, "base64").toString("utf8");
    const normalizedDecoded = stripWrappingQuotes(decoded)
      .replace(/\\\\n/g, "\n")
      .replace(/\\n/g, "\n")
      .replace(/\r\n/g, "\n");
    const decodedPemMatch = normalizedDecoded.match(
      /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]+-----END [A-Z ]*PRIVATE KEY-----/
    );
    if (decodedPemMatch?.[0]) {
      return `${decodedPemMatch[0].trim()}\n`;
    }
  } catch {
    // Ignore and throw clearer error below.
  }

  throw new Error(
    "FIREBASE_ADMIN_PRIVATE_KEY is invalid. Expected a service-account PEM private key."
  );
}

type AdminCredential = {
  projectId: string;
  clientEmail: string;
  privateKey: string;
};

function parseServiceAccountJson(raw: string): AdminCredential | null {
  const candidate = stripWrappingQuotes(raw);
  const parseCandidate = (jsonText: string): AdminCredential | null => {
    try {
      const parsed = JSON.parse(jsonText) as {
        project_id?: string;
        client_email?: string;
        private_key?: string;
      };
      if (!parsed.project_id || !parsed.client_email || !parsed.private_key) {
        return null;
      }
      return {
        projectId: parsed.project_id,
        clientEmail: parsed.client_email,
        privateKey: normalizePrivateKey(parsed.private_key),
      };
    } catch {
      return null;
    }
  };

  if (candidate.startsWith("{")) {
    return parseCandidate(candidate);
  }

  try {
    const decoded = Buffer.from(candidate, "base64").toString("utf8");
    if (decoded.startsWith("{")) {
      return parseCandidate(decoded);
    }
  } catch {
    // Ignore and fall through.
  }

  return null;
}

function resolveAdminCredential(): AdminCredential {
  const jsonEnv = process.env.FIREBASE_ADMIN_CREDENTIALS_JSON;
  if (jsonEnv) {
    const parsed = parseServiceAccountJson(jsonEnv);
    if (!parsed) {
      throw new Error(
        "FIREBASE_ADMIN_CREDENTIALS_JSON is invalid. Expected raw JSON or base64-encoded JSON service account."
      );
    }
    return parsed;
  }

  return {
    projectId: getRequiredEnv("FIREBASE_ADMIN_PROJECT_ID"),
    clientEmail: getRequiredEnv("FIREBASE_ADMIN_CLIENT_EMAIL"),
    privateKey: normalizePrivateKey(getRequiredEnv("FIREBASE_ADMIN_PRIVATE_KEY")),
  };
}

function getAdminApp(): App {
  if (adminApp) return adminApp;

  if (getApps().length > 0) {
    adminApp = getApps()[0]!;
    return adminApp;
  }

  const credential = resolveAdminCredential();

  try {
    adminApp = initializeApp({
      credential: cert({
        projectId: credential.projectId,
        clientEmail: credential.clientEmail,
        privateKey: credential.privateKey,
      }),
      projectId: credential.projectId,
    });
  } catch (error) {
    throw new Error(
      `Failed to initialize Firebase Admin SDK. ${error instanceof Error ? error.message : "Unknown error."}`
    );
  }

  return adminApp;
}

export function adminAuth() {
  return getAuth(getAdminApp());
}

export function adminDb() {
  return getFirestore(getAdminApp());
}
