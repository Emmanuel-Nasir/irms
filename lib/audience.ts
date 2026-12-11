import { prisma } from "@/lib/prisma";

const insensitive = (v: string) => ({ equals: v, mode: "insensitive" as const });

/**
 * Email addresses of everyone an announcement reaches, leaving out the author and anyone
 * who switched off "Email me" under My Account.
 */
export async function announcementEmails(opts: { classId: string | null; targetStake: string | null; authorId: string }) {
  let where: object;
  if (opts.classId) {
    where = {
      OR: [
        { student: { enrollments: { some: { classId: opts.classId, status: { not: "DROPPED" } } } } },
        { teacher: { classes: { some: { id: opts.classId } } } },
      ],
    };
  } else if (opts.targetStake) {
    where = { OR: [{ student: { stake: insensitive(opts.targetStake) } }, { stake: insensitive(opts.targetStake) }, { role: { in: ["TEACHER", "AREA_ADMIN"] } }] };
  } else {
    where = {};
  }
  const people = await prisma.user.findMany({
    where: { AND: [where, { emailNotices: true, id: { not: opts.authorId } }] },
    select: { email: true },
  });
  return people.map((p) => p.email);
}

// Events go to every student and teacher (only one stake's, when the leader is stake-limited)
export async function eventEmails(opts: { stake: string | null; creatorId: string }) {
  const people = await prisma.user.findMany({
    where: {
      emailNotices: true,
      id: { not: opts.creatorId },
      OR: opts.stake
        ? [{ student: { stake: insensitive(opts.stake) } }, { stake: insensitive(opts.stake) }]
        : [{ role: { in: ["STUDENT", "TEACHER", "COORDINATOR", "STAKE_ADMIN", "AREA_ADMIN"] } }],
    },
    select: { email: true },
  });
  return people.map((p) => p.email);
}
