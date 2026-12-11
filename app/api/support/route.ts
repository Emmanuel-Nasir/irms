import { NextRequest, NextResponse, after } from "next/server";
import { prisma } from "@/lib/prisma";
import { ALL_ROLES, requireRole } from "@/lib/permissions";
import { canHandleSupport, stakeOf, SUPPORT_CATEGORIES, supportTeamEmails, ticketScope } from "@/lib/support";
import { appUrl, footer, sendMany } from "@/lib/mail";
import { audit } from "@/lib/audit";

const listSelect = {
  id: true,
  subject: true,
  category: true,
  status: true,
  lastActivityAt: true,
  createdAt: true,
  user: { select: { name: true, email: true, role: true } },
  _count: { select: { messages: true } },
  messages: { orderBy: { createdAt: "desc" as const }, take: 1, select: { body: true, fromStaff: true } },
};

// Your own requests; leaders also get the inbox of everyone else's
export async function GET() {
  const auth = await requireRole(ALL_ROLES);
  if (!auth.ok) return auth.response;
  const handler = canHandleSupport(auth.user);

  const [mine, inbox] = await Promise.all([
    prisma.supportTicket.findMany({ where: { userId: auth.user.id }, orderBy: { lastActivityAt: "desc" }, take: 50, select: listSelect }),
    handler
      ? prisma.supportTicket.findMany({
          where: { ...ticketScope(auth.user), userId: { not: auth.user.id } },
          orderBy: [{ status: "asc" }, { lastActivityAt: "desc" }],
          take: 200,
          select: listSelect,
        })
      : Promise.resolve([]),
  ]);
  const shape = (t: (typeof mine)[number]) => ({
    id: t.id,
    subject: t.subject,
    category: t.category,
    status: t.status,
    lastActivityAt: t.lastActivityAt,
    createdAt: t.createdAt,
    from: t.user.name,
    fromEmail: t.user.email,
    fromRole: t.user.role,
    messages: t._count.messages,
    preview: t.messages[0]?.body.slice(0, 140) ?? "",
    lastFromStaff: t.messages[0]?.fromStaff ?? false,
  });
  return NextResponse.json({ canHandle: handler, categories: SUPPORT_CATEGORIES, mine: mine.map(shape), inbox: inbox.map(shape) });
}

export async function POST(req: NextRequest) {
  const auth = await requireRole(ALL_ROLES);
  if (!auth.ok) return auth.response;
  const body = await req.json().catch(() => ({}));
  const subject = typeof body.subject === "string" ? body.subject.replace(/\s+/g, " ").trim() : "";
  const text = typeof body.body === "string" ? body.body.trim() : "";
  const category = SUPPORT_CATEGORIES.find((c) => c === body.category) ?? "Other";
  if (subject.length < 3 || subject.length > 150) return NextResponse.json({ error: "Give your request a short title (3 to 150 characters)" }, { status: 400 });
  if (text.length < 5 || text.length > 5000) return NextResponse.json({ error: "Describe what's happening (up to 5,000 characters)" }, { status: 400 });

  const open = await prisma.supportTicket.count({ where: { userId: auth.user.id, status: { not: "CLOSED" } } });
  if (open >= 5) return NextResponse.json({ error: "You already have 5 open requests. Wait for an answer or close one first." }, { status: 429 });

  const ticket = await prisma.supportTicket.create({
    data: { userId: auth.user.id, subject, category, messages: { create: { authorId: auth.user.id, body: text } } },
  });
  await audit(auth.user, "SUPPORT_REQUEST", `${auth.user.name} asked for help: "${subject}"`, ticket.id);

  const base = appUrl(req.nextUrl.origin);
  after(async () => {
    const team = await supportTeamEmails(await stakeOf(auth.user.id), auth.user.id);
    await sendMany(
      team,
      `[IRMS support] ${subject}`,
      `${auth.user.name} asked for help (${category}):\n\n${text}\n\nAnswer it here:\n${base}/dashboard/support?t=${ticket.id}` + footer(base)
    );
  });
  return NextResponse.json({ success: true, id: ticket.id }, { status: 201 });
}
