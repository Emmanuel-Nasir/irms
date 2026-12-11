import { NextRequest, NextResponse, after } from "next/server";
import bcrypt from "bcrypt";
import { prisma } from "@/lib/prisma";
import { passwordProblem } from "@/lib/passwords";
import { hashResetToken } from "@/lib/resetToken";
import { appUrl, footer, sendMail } from "@/lib/mail";
import { audit } from "@/lib/audit";

async function findReset(token: unknown) {
  if (typeof token !== "string" || token.length < 20 || token.length > 100) return null;
  const reset = await prisma.passwordReset.findUnique({
    where: { tokenHash: hashResetToken(token) },
    include: { user: { select: { id: true, name: true, email: true, passwordHash: true } } },
  });
  if (!reset || reset.usedAt || reset.expiresAt < new Date()) return null;
  return reset;
}

// Lets the reset page say "this link has expired" before the person types anything
export async function GET(req: NextRequest) {
  const reset = await findReset(req.nextUrl.searchParams.get("token"));
  if (!reset) return NextResponse.json({ valid: false });
  return NextResponse.json({ valid: true, name: reset.user.name.split(" ")[0] });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const reset = await findReset(body.token);
  if (!reset) {
    return NextResponse.json({ error: "This link has expired or was already used. Ask for a new one." }, { status: 400 });
  }
  const { user } = reset;
  const problem = passwordProblem(body.password, { name: user.name, email: user.email });
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });
  if (await bcrypt.compare(body.password, user.passwordHash)) {
    return NextResponse.json({ error: "Choose a password different from your old one" }, { status: 400 });
  }

  // Signs the account out everywhere, unlocks it, and uses up every reset link it had
  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: await bcrypt.hash(body.password, 12),
        sessionVersion: { increment: 1 },
        mustChangePassword: false,
        failedLoginCount: 0,
        lockedUntil: null,
      },
    }),
    prisma.passwordReset.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: new Date() } }),
  ]);
  await audit({ id: user.id, name: user.name }, "PASSWORD_RESET", `${user.name} reset their password with an email link`, user.id);

  const base = appUrl(req.nextUrl.origin);
  after(() =>
    sendMail(
      user.email,
      "Your IRMS password was changed",
      `Hello ${user.name.split(" ")[0]},\n\nThe password for your IRMS account was just changed with a reset link, and every device was signed out.\n\nIf this wasn't you, contact your institute coordinator straight away.` +
        footer(base)
    )
  );
  return NextResponse.json({ success: true });
}
