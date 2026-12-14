import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";

export interface AuthenticatedEmployee {
  name: string;
  email: string;
  role: string;
  badge: string;
  image?: string | null;
  exp: number;
}

const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function getPasscode(): string {
  return process.env.EMPLOYEE_PORTAL_PASSCODE || "RHYGEN2026";
}

function getSigningSecret(): string {
  return (
    process.env.JWT_SECRET ||
    process.env.EMPLOYEE_PORTAL_SECRET ||
    "rhygen-local-dev-signing-secret"
  );
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function verifyEmployeePasscode(passcode: string): boolean {
  return safeEqual(passcode.trim(), getPasscode());
}

export function signEmployeeToken(payload: Omit<AuthenticatedEmployee, "exp">): string {
  const fullPayload: AuthenticatedEmployee = {
    ...payload,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyEmployeeToken(token: string): AuthenticatedEmployee | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  const expectedSig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  if (!safeEqual(providedSig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as AuthenticatedEmployee;
    if (!parsed.name || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) return null;
  return header.slice(7).trim() || null;
}

export function requireEmployeeAuth(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: "Employee authentication required." });
    return;
  }
  const employee = verifyEmployeeToken(token);
  if (!employee) {
    res.status(401).json({ error: "Invalid or expired employee session." });
    return;
  }
  (req as Request & { employee?: AuthenticatedEmployee }).employee = employee;
  next();
}
