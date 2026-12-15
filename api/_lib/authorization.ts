export type AdminClaims = {
  admin?: unknown;
};

export function isAdminClaims(claims: AdminClaims): boolean {
  return claims.admin === true;
}
