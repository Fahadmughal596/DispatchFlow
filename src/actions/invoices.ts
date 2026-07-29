"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { documentChecklist } from "@/lib/required-documents";
import { invoiceNumber, receiptNumber } from "@/lib/utils";

function addMonths(date: Date, months: number) {
  const next = new Date(date);
  next.setMonth(next.getMonth() + months);
  return next;
}

export async function createInvoiceAction(formData: FormData) {
  const user = await requireUser();
  if (user.role !== "CONSULTANT_DISPATCHER") redirect("/");

  const truckerId = Number(formData.get("truckerId"));
  const loadIds = [...new Set(formData.getAll("loadIds").map(Number))]
    .filter((id) => Number.isInteger(id) && id > 0);
  const dueDateRaw = String(formData.get("dueDate") || "");
  const notes = String(formData.get("notes") || "").trim();

  if (!Number.isInteger(truckerId) || !loadIds.length) {
    redirect("/consultant/invoices?error=Select+an+assigned+trucker+and+at+least+one+load.");
  }

  const trucker = await db.truckerProfile.findFirst({
    where: { id: truckerId, assignedConsultantId: user.id },
    include: { lead: true }
  });
  if (!trucker) redirect("/consultant/invoices?error=Assigned+trucker+not+found.");

  const loads = await db.load.findMany({
    where: {
      id: { in: loadIds },
      truckerId,
      consultantId: user.id
    },
    orderBy: [{ pickupAt: "asc" }, { createdAt: "asc" }]
  });
  if (loads.length !== loadIds.length) {
    redirect("/consultant/invoices?error=One+or+more+selected+loads+are+not+available.");
  }
  const alreadyInvoiced = await db.invoiceItem.findFirst({
    where: {
      loadRef: { in: loads.map((load) => load.loadRef) },
      invoice: { status: { not: "CANCELLED" } }
    },
    select: { loadRef: true }
  });
  if (alreadyInvoiced) {
    redirect(`/consultant/invoices?error=${encodeURIComponent(`${alreadyInvoiced.loadRef} is already on an invoice.`)}`);
  }

  const checklist = await documentChecklist(trucker.id);
  const missingDocuments = checklist
    .filter((item) => !item.complete)
    .map((item) => item.type);

  if (missingDocuments.length) {
    redirect(
      `/consultant/invoices?error=${encodeURIComponent(
        `Invoice cannot be created until mandatory documents are complete: ${missingDocuments.join(", ")}`
      )}`
    );
  }

  const existingInvoiceCount = await db.invoice.count({ where: { truckerId } });
  const isFirstInvoice = existingInvoiceCount === 0;
  const createdAt = new Date();
  const commissionBps = trucker.selectedCommissionBps ?? 500;
  const dispatchPercentage = commissionBps / 100;
  const invoiceItems = loads.map((load) => {
    const totalCents = Math.round((load.rateCents * commissionBps) / 10000);
    return {
      description: `Dispatch fee for ${load.loadRef}`,
      quantity: 1,
      unitCents: totalCents,
      totalCents,
      loadRef: load.loadRef,
      loadDate: load.pickupAt ?? load.createdAt,
      broker: load.broker,
      origin: load.pickupLocation,
      destination: load.deliveryLocation,
      loadAmountCents: load.rateCents,
      dispatchPercentage
    };
  });
  const amountCents = invoiceItems.reduce((sum, item) => sum + item.totalCents, 0);
  const description = `${loads.length} load${loads.length === 1 ? "" : "s"} — ${dispatchPercentage}% dispatch fee`;

  const invoice = await db.$transaction(async (tx) => {
    const created = await tx.invoice.create({
      data: {
        invoiceNumber: `TEMP-${randomUUID()}`,
        truckerId,
        consultantId: user.id,
        amountCents,
        description,
        notes: notes || null,
        dueDate: dueDateRaw ? new Date(`${dueDateRaw}T23:59:59`) : null,
        isFirstInvoice,
        agingStartsAt: isFirstInvoice ? addMonths(createdAt, 1) : null,
        status: "PENDING_APPROVAL",
        items: {
          create: invoiceItems
        }
      }
    });

    if (trucker.lead) {
      await tx.lead.update({
        where: { id: trucker.lead.id },
        data: { currentStatus: "PENDING_INVOICE" }
      });
      await tx.leadStatusHistory.create({
        data: {
          leadId: trucker.lead.id,
          status: "PENDING_INVOICE",
          changedBy: user.id,
          note: "Invoice submitted and pending approval."
        }
      });
    }

    return created;
  });

  await db.invoice.update({
    where: { id: invoice.id },
    data: { invoiceNumber: invoiceNumber(invoice.id) }
  });

  const admins = await db.user.findMany({ where: { role: "SUPER_ADMIN" }, select: { id: true } });
  if (admins.length) {
    await db.notification.createMany({
      data: admins.map((admin) => ({
        userId: admin.id,
        title: "Invoice awaiting approval",
        message: `${user.name} submitted ${invoiceNumber(invoice.id)} for approval.`,
        url: "/super-admin/invoices"
      }))
    });
  }

  await audit(user.id, "INVOICE_DRAFT_CREATED", "Invoice", invoice.id);
  revalidatePath("/consultant/invoices");
  redirect("/consultant/invoices?success=Invoice+submitted+for+Super+Admin+approval.");
}

export async function updateInvoiceAction(formData: FormData) {
  const user = await requireUser();
  if (user.role !== "SUPER_ADMIN") redirect("/");

  const invoiceId = Number(formData.get("invoiceId"));
  const dueDateRaw = String(formData.get("dueDate") || "");
  const notes = String(formData.get("notes") || "").trim();
  const invoice = await db.invoice.findUnique({
    where: { id: invoiceId },
    include: { items: true }
  });
  if (!invoice || !["DRAFT", "PENDING_APPROVAL"].includes(invoice.status)) {
    redirect("/super-admin/invoices?error=Only+pending+invoices+can+be+edited.");
  }

  const updates = invoice.items.map((item) => {
    const loadAmount = Number(formData.get(`loadAmount_${item.id}`));
    const percentage = Number(formData.get(`percentage_${item.id}`));
    const broker = String(formData.get(`broker_${item.id}`) || "").trim();
    const origin = String(formData.get(`origin_${item.id}`) || "").trim();
    const destination = String(formData.get(`destination_${item.id}`) || "").trim();
    if (!Number.isFinite(loadAmount) || loadAmount < 0 ||
        !Number.isFinite(percentage) || percentage < 0 || percentage > 100) {
      redirect("/super-admin/invoices?error=Enter+valid+load+amounts+and+percentages.");
    }
    const loadAmountCents = Math.round(loadAmount * 100);
    const totalCents = Math.round(loadAmountCents * percentage / 100);
    return {
      id: item.id,
      data: {
        broker: broker || null,
        origin: origin || null,
        destination: destination || null,
        loadAmountCents,
        dispatchPercentage: percentage,
        unitCents: totalCents,
        totalCents
      }
    };
  });
  const amountCents = updates.reduce((sum, item) => sum + item.data.totalCents, 0);

  await db.$transaction(async (tx) => {
    for (const item of updates) {
      await tx.invoiceItem.update({ where: { id: item.id }, data: item.data });
    }
    await tx.invoice.update({
      where: { id: invoice.id },
      data: {
        amountCents,
        dueDate: dueDateRaw ? new Date(`${dueDateRaw}T23:59:59`) : null,
        notes: notes || null
      }
    });
  });

  await audit(user.id, "INVOICE_UPDATED", "Invoice", invoice.id);
  revalidatePath("/super-admin/invoices");
  revalidatePath(`/print/invoice/${invoice.id}`);
  redirect("/super-admin/invoices?success=Invoice+updated+and+total+recalculated.");
}

export async function approveInvoiceAction(formData: FormData) {
  const user = await requireUser();
  if (user.role !== "SUPER_ADMIN") redirect("/");

  const invoiceId = Number(formData.get("invoiceId"));
  const invoice = await db.invoice.findUnique({
    where: { id: invoiceId },
    include: { trucker: { include: { user: true, lead: true } } }
  });
  if (!invoice || !["DRAFT", "PENDING_APPROVAL"].includes(invoice.status)) return;

  await db.$transaction(async (tx) => {
    await tx.invoice.update({
      where: { id: invoice.id },
      data: { status: "SENT", sentAt: new Date() }
    });
    if (invoice.trucker.lead) {
      await tx.lead.update({
        where: { id: invoice.trucker.lead.id },
        data: { currentStatus: "INVOICE_SENT" }
      });
      await tx.leadStatusHistory.create({
        data: {
          leadId: invoice.trucker.lead.id,
          status: "INVOICE_SENT",
          changedBy: user.id,
          note: `${invoice.invoiceNumber} approved and sent.`
        }
      });
    }
    await tx.notification.create({
      data: {
        userId: invoice.trucker.userId,
        title: "Invoice ready",
        message: `${invoice.invoiceNumber} is ready in your portal.`,
        url: `/portal/invoices/${invoice.id}/pay`
      }
    });
  });

  await audit(user.id, "INVOICE_APPROVED_AND_SENT", "Invoice", invoice.id);
  revalidatePath("/super-admin/invoices");
  revalidatePath("/portal/invoices");
  revalidatePath("/portal/payments");
}

export async function payInvoiceAction(formData: FormData) {
  const user = await requireUser();
  if (user.role !== "TRUCKER" || !user.truckerProfile) redirect("/");

  const invoiceId = Number(formData.get("invoiceId"));
  const signerName = String(formData.get("signerName") || "").trim();
  const accept = formData.get("accept");

  const invoice = await db.invoice.findFirst({
    where: {
      id: invoiceId,
      truckerId: user.truckerProfile.id,
      status: { in: ["SENT", "VIEWED", "UNPAID"] }
    },
    include: {
      agreement: true,
      consultant: { include: { consultantProfile: true } },
      trucker: { include: { lead: true } }
    }
  });
  if (!invoice) redirect("/portal/payments?view=due&error=Invoice+not+available+for+payment.");

  const checklist = await documentChecklist(user.truckerProfile.id);
  const missing = checklist.filter((item) => !item.complete).map((item) => item.type);
  if (missing.length) {
    redirect(`/portal/documents?error=${encodeURIComponent(`Upload mandatory documents before payment: ${missing.join(", ")}`)}`);
  }

  const firstPayment = !(await db.payment.findFirst({
    where: { truckerId: user.truckerProfile.id, status: "SUCCEEDED" }
  }));

  if (firstPayment && (!signerName || accept !== "on")) {
    redirect(`/portal/invoices/${invoice.id}/pay?error=Acknowledge+the+agreement+before+payment.`);
  }

  /*
   * The trucker's selected commission rate represents the complete
   * DispatchFlow commission for this invoice.
   *
   * Example:
   * 5% total commission = 500 basis points
   * Dispatcher receives 2.5%
   * Company receives 2.5%
   */
  const processorFeeCents =
    Math.round(invoice.amountCents * 0.029) + 30;

  const dispatcherCommissionCents = Math.floor(
    invoice.amountCents / 2
  );

  const companyCommissionCents =
    invoice.amountCents - dispatcherCommissionCents;

  const companyNetCents = Math.max(
    0,
    companyCommissionCents - processorFeeCents
  );

  await db.$transaction(async (tx) => {
    if (firstPayment && !invoice.agreement) {
      await tx.agreement.create({
        data: {
          truckerId: user.truckerProfile!.id,
          invoiceId: invoice.id,
          signerName,
          acceptanceCode: `AGR-${randomUUID()}`
        }
      });

      if (invoice.trucker.lead) {
        await tx.leadStatusHistory.create({
          data: {
            leadId: invoice.trucker.lead.id,
            status: "CONTRACT_MADE",
            changedBy: user.id,
            note: "Agreement acknowledged during first payment."
          }
        });
      }
    }

    const payment = await tx.payment.create({
      data: {
        invoiceId: invoice.id,
        truckerId: user.truckerProfile!.id,
        amountCents: invoice.amountCents,
        processorFeeCents,
        dispatcherCommissionCents,
        companyNetCents,
        paymentMethod: "DEMO_GATEWAY",
        transactionId: `demo_${randomUUID()}`,
        status: "SUCCEEDED",
        paidAt: new Date()
      }
    });
    await tx.payment.update({
      where: { id: payment.id },
      data: { receiptNumber: receiptNumber(payment.id) }
    });

    await tx.invoice.update({
      where: { id: invoice.id },
      data: { status: "PAID", paidAt: new Date() }
    });

    await tx.truckerProfile.update({
      where: { id: user.truckerProfile!.id },
      data: { accountStatus: "ACTIVE", activatedAt: new Date() }
    });

    if (invoice.trucker.lead) {
      await tx.lead.update({
        where: { id: invoice.trucker.lead.id },
        data: { currentStatus: "INVOICE_PAID" }
      });
      await tx.leadStatusHistory.create({
        data: {
          leadId: invoice.trucker.lead.id,
          status: "INVOICE_PAID",
          changedBy: user.id,
          note: "Payment confirmed and account activated."
        }
      });
    }

    await tx.notification.createMany({
      data: [
        {
          userId: invoice.consultantId,
          title: "Payment received",
          message: `${invoice.invoiceNumber} has been paid.`,
          url: "/consultant/payments"
        },
        ...(await tx.user.findMany({ where: { role: "SUPER_ADMIN" }, select: { id: true } })).map((admin) => ({
          userId: admin.id,
          title: "Payment received",
          message: `${invoice.invoiceNumber} has been paid.`,
          url: "/super-admin/payments"
        }))
      ]
    });
  });

  await audit(user.id, "PAYMENT_COMPLETED", "Invoice", invoice.id);
  revalidatePath("/portal/invoices");
  revalidatePath("/portal/payments");
  revalidatePath("/portal/dashboard");
  redirect("/portal/payments?view=history&success=Payment+completed+and+receipt+generated.");
}
