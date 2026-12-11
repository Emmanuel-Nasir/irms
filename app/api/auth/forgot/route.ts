import { NextRequest, NextResponse, after } from "next/server";
import { prisma } from "@/lib/prisma";
import { appUrl, footer, sendMail } from "@/lib/mail";
import { newResetToken, RESET_MINUTES } from "@/lib/resetToken";
import { audit } from "@/lib/audit";

// Always gives the same answer, so nobody can use this to find out who has an account.
const SAME_ANSWER = {
  success: true,
  message: "If that email belongs to an IRMS account, a reset link is on its way. Check your inbox and spam folder.",
};

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) {
    return NextResponse.json({ error: "Enter the email you sign in with" }, { status: 400 });
  }

  const user = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
    select: { id: true, name: true, email: true },
  });
  if (!user) return NextResponse.json(SAME_ANSWER);

  // At most 3 links an hour per account, and 30 across everyone, so this can't be used to flood inboxes
  const hourAgo = new Date(Date.now() - 3600000);
  const [recent, everyone] = await Promise.all([
    prisma.passwordReset.count({ where: { userId: user.id, createdAt: { gte: hourAgo } } }),
    prisma.passwordReset.count({ where: { createdAt: { gte: hourAgo } } }),
  ]);
  if (recent >= 3 || everyone >= 30) return NextResponse.json(SAME_ANSWER);

  const { token, hash } = newResetToken();
  await prisma.passwordReset.create({
    data: { userId: user.id, tokenHash: hash, expiresAt: new Date(Date.now() + RESET_MINUTES * 60000) },
  });

  const base = appUrl(req.nextUrl.origin);
  const link = `${base}/reset?token=${token}`;
  after(async () => {
    await sendMail(
      user.email,
      "Reset your IRMS password",
      `Hello ${user.name.split(" ")[0]},\n\nSomeone (hopefully you) asked to reset the password for your IRMS account.\n\nChoose a new password here (the link works once and expires in ${RESET_MINUTES} minutes):\n${link}\n\nIf you didn't ask for this, you can ignore this email: your password stays the same.` +
        footer(base)
    );
    await audit({ id: user.id, name: user.name }, "PASSWORD_RESET_REQUESTED", `${user.name} asked for a password reset link`, user.id);
  });
  return NextResponse.json(SAME_ANSWER);
}
