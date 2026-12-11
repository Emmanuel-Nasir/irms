import { NextRequest, NextResponse, after } from "next/server";
import { prisma } from "@/lib/prisma";
import { ALL_ROLES, requireRole, type AuthUser } from "@/lib/permissions";
import { canHandleSupport, stakeOf, supportTeamEmails, ticketScope } from "@/lib/support";
import { appUrl, footer, sendMail, sendMany } from "@/lib/mail";
import { audit } from "@/lib/audit";

// The person who asked can always open their request; leaders can open those in their scope
async function openTicket(user: AuthUser, id: string) {
  const ticket = await prisma.supportTicket.findUnique({
    where: { id },
    include: { user: { select: { id: true, name: true, email: true, role: true } } },
  });
  if (!ticket) return null;
  const isOwner = ticket.userId === user.id;
  if (isOwner) return { ticket, isOwner, asStaff: false };
  if (!canHandleSupport(user)) return null;
  const inScope = await prisma.supportTicket.count({ where: { id, ...ticketScope(user) } });
  return inScope ? { ticket, isOwner, asStaff: true } : null;
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireRole(ALL_ROLES);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const found = await openTicket(auth.user, id);
  if (!found) return NextResponse.json({ error: "Request not found" }, { status: 404 });

  const messages = await prisma.supportMessage.findMany({
    where: { ticketId: id },
    orderBy: { createdAt: "asc" },
    select: { id: true, body: true, fromStaff: true, createdAt: true, author: { select: { id: true, name: true } } },
  });
  const t = found.ticket;
  return NextResponse.json({
    id: t.id,
    subject: t.subject,
    category: t.category,
    status: t.status,
    createdAt: t.createdAt,
    from: { name: t.user.name, email: t.user.email, role: t.user.role },
    asStaff: found.asStaff,
    messages: messages.map((m) => ({ id: m.id, body: m.body, fromStaff: m.fromStaff, createdAt: m.createdAt, author: m.author.name, mine: m.author.id === auth.user.id })),
  });
}

// A reply. Leaders' replies mark the request answered and email the person who asked.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireRole(ALL_ROLES);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const found = await openTicket(auth.user, id);
  if (!found) return NextResponse.json({ error: "Request not found" }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const text = typeof body.body === "string" ? body.body.trim() : "";
  if (text.length < 1 || text.length > 5000) return NextResponse.json({ error: "Write a reply (up to 5,000 characters)" }, { status: 400 });

  const { ticket, asStaff } = found;
  await prisma.$transaction([
    prisma.supportMessage.create({ data: { ticketId: id, authorId: auth.user.id, body: text, fromStaff: asStaff } }),
    prisma.supportTicket.update({ where: { id }, data: { status: asStaff ? "ANSWERED" : "OPEN", lastActivityAt: new Date() } }),
  ]);
  if (asStaff) await audit(auth.user, "SUPPORT_REPLY", `${auth.user.name} answered "${ticket.subject}"`, id);

  const base = appUrl(req.nextUrl.origin);
  const link = `${base}/dashboard/support?t=${id}`;
  after(async () => {
    if (asStaff) {
      await sendMail(
        ticket.user.email,
        `Re: ${ticket.subject}`,
        `Hello ${ticket.user.name.split(" ")[0]},\n\n${auth.user.name} answered your support request:\n\n${text}\n\nReply or see the whole conversation here:\n${link}` + footer(base)
      );
    } else {
      // Tell the leaders who already answered; if nobody has yet, the whole support team
      const answered = await prisma.supportMessage.findMany({
        where: { ticketId: id, fromStaff: true },
        distinct: ["authorId"],
        select: { author: { select: { email: true } } },
      });
      const to = answered.length ? answered.map((a) => a.author.email) : await supportTeamEmails(await stakeOf(ticket.userId), auth.user.id);
      await sendMany(to, `[IRMS support] Re: ${ticket.subject}`, `${auth.user.name} replied:\n\n${text}\n\nAnswer here:\n${link}` + footer(base));
    }
  });
  return NextResponse.json({ success: true });
}

// Close or reopen a request
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireRole(ALL_ROLES);
  if (!auth.ok) return auth.response;
  const { id } = await params;
  const found = await openTicket(auth.user, id);
  if (!found) return NextResponse.json({ error: "Request not found" }, { status: 404 });
  const body = await req.json().catch(() => ({}));
  if (body.status !== "CLOSED" && body.status !== "OPEN") return NextResponse.json({ error: "Choose close or reopen" }, { status: 400 });
  await prisma.supportTicket.update({ where: { id }, data: { status: body.status, lastActivityAt: new Date() } });
  await audit(auth.user, body.status === "CLOSED" ? "SUPPORT_CLOSED" : "SUPPORT_REOPENED", `${auth.user.name} ${body.status === "CLOSED" ? "closed" : "reopened"} "${found.ticket.subject}"`, id);
  return NextResponse.json({ success: true });
}
