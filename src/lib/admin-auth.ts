import crypto from "node:crypto";

export function getAdminPassword(): string | null {
  const pwd = process.env.ADMIN_PASSWORD;
  if (!pwd || pwd.trim().length === 0) {
    return null;
  }
  return pwd;
}

export function isAuthorizedAdminRequest(request: Request): boolean {
  const expected = getAdminPassword();
  if (!expected) {
    return false;
  }

  const headerPwd = request.headers.get("x-admin-password");
  const authHeader = request.headers.get("authorization");
  const bearerPwd =
    authHeader && authHeader.startsWith("Bearer ")
      ? authHeader.slice("Bearer ".length)
      : null;

  const candidate = headerPwd ?? bearerPwd;
  if (!candidate) {
    return false;
  }

  const a = Buffer.from(candidate, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

