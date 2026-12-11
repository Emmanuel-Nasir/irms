import { prisma } from "@/lib/prisma";
import { stakeScope, STAFF, type AuthUser } from "@/lib/permissions";

export const SUPPORT_CATEGORIES = [
  "Signing in",
  "Check-in & attendance",
  "Classes & enrollment",
  "Graduation & credits",
  "Something isn't working",
  "Other",
] as const;

// Leaders answer support requests. Stake-limited leaders only see requests from their stake.
export function canHandleSupport(user: AuthUser) {
  return user.role === "SUPER_ADMIN" || STAFF.includes(user.role);
}

export function ticketScope(user: AuthUser) {
  const stake = stakeScope(user);
  if (!stake) return {};
  const match = { equals: stake, mode: "insensitive" as const };
  return { user: { OR: [{ stake: match }, { student: { stake: match } }] } };
}

// Whose stake a person belongs to (students carry it on their student record)
export async function stakeOf(userId: string) {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { stake: true, student: { select: { stake: true } } } });
  return u?.student?.stake ?? u?.stake ?? null;
}

/**
 * Who hears about a new request: super admins, area admins, and the stake's own admins
 * and coordinators. SUPPORT_EMAIL (optional) also gets a copy.
 */
export async function supportTeamEmails(ownerStake: string | null, skipUserId?: string) {
  const people = await prisma.user.findMany({
    where: {
      id: skipUserId ? { not: skipUserId } : undefined,
      OR: [
        { role: { in: ["SUPER_ADMIN", "AREA_ADMIN"] } },
        ...(ownerStake
          ? [{ role: { in: ["STAKE_ADMIN" as const, "COORDINATOR" as const] }, stake: { equals: ownerStake, mode: "insensitive" as const } }]
          : []),
      ],
    },
    select: { email: true },
  });
  const list = people.map((p) => p.email);
  if (process.env.SUPPORT_EMAIL) list.push(process.env.SUPPORT_EMAIL);
  return [...new Set(list)];
}
