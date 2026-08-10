import { NextRequest, NextResponse } from "next/server";
import { InvoiceReminderType } from "@/app/generated/prisma/client";
import { prisma } from "@/app/lib/prisma";
import { buildInvoiceReminderEmail, sendEmail } from "@/app/lib/email";

export const dynamic = "force-dynamic";

function startOfDay(value: Date) {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
}

function calendarDaysBetween(from: Date, to: Date) {
  return Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / 86_400_000);
}

function nextReminderType(dueDate: Date, today: Date, sentTypes: InvoiceReminderType[]) {
  const daysUntilDue = calendarDaysBetween(today, dueDate);
  if (daysUntilDue > 0 && daysUntilDue <= 3 && !sentTypes.includes("DUE_SOON")) return "DUE_SOON" as const;
  if (daysUntilDue === 0 && !sentTypes.includes("DUE_TODAY")) return "DUE_TODAY" as const;
  if (daysUntilDue <= -10 && !sentTypes.includes("OVERDUE_10")) return "OVERDUE_10" as const;
  if (daysUntilDue <= -3 && !sentTypes.includes("OVERDUE_3")) return "OVERDUE_3" as const;
  return null;
}

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const today = startOfDay(new Date());
  const threeDaysAhead = new Date(today);
  threeDaysAhead.setDate(threeDaysAhead.getDate() + 4);
  const invoices = await prisma.projectInvoice.findMany({
    where: { status: "PENDING", dueDate: { lt: threeDaysAhead }, project: { clientEmail: { not: null } } },
    select: {
      id: true,
      description: true,
      amountCents: true,
      dueDate: true,
      paymentInstructions: true,
      reminders: { select: { type: true } },
      project: { select: { name: true, clientName: true, clientEmail: true, studio: { select: { name: true } } } },
    },
  });

  let sent = 0;
  let skipped = 0;
  let failed = 0;
  for (const invoice of invoices) {
    const type = nextReminderType(invoice.dueDate, today, invoice.reminders.map((reminder) => reminder.type));
    const email = invoice.project.clientEmail;
    if (!type || !email) { skipped += 1; continue; }

    const message = buildInvoiceReminderEmail({
      clientName: invoice.project.clientName,
      clientEmail: email,
      studioName: invoice.project.studio.name,
      projectName: invoice.project.name,
      description: invoice.description,
      amountCents: invoice.amountCents,
      dueDate: invoice.dueDate,
      type,
      paymentInstructions: invoice.paymentInstructions,
    });
    const delivered = await sendEmail({ to: email, ...message, idempotencyKey: `invoice-reminder-${invoice.id}-${type}` });
    if (!delivered) { failed += 1; continue; }

    try {
      await prisma.invoiceReminder.create({ data: { invoiceId: invoice.id, type, email } });
      sent += 1;
    } catch (error) {
      const code = typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
      if (code === "P2002") skipped += 1;
      else throw error;
    }
  }

  return NextResponse.json({ ok: true, checked: invoices.length, sent, skipped, failed });
}
