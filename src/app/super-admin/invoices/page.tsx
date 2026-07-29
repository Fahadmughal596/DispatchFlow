import React from "react";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { approveInvoiceAction, updateInvoiceAction } from "@/actions/invoices";
import { Flash } from "@/components/flash";
import { StatusBadge } from "@/components/status-badge";
import { date, money } from "@/lib/utils";

export default async function AdminInvoicesPage({
  searchParams
}: {
  searchParams: Promise<{ success?: string; error?: string }>;
}) {
  await requireRole("SUPER_ADMIN");
  const query = await searchParams;
  const invoices = await db.invoice.findMany({
    include: {
      trucker: { include: { user: true } },
      consultant: true,
      payment: true,
      items: true
    },
    orderBy: { createdAt: "desc" }
  });

  return (
    <>
      <div className="page-header"><div><h1>Invoices</h1><p>Approve, send and monitor all portal invoices.</p></div></div>
      <Flash success={query.success} error={query.error} />
      <div className="card">
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Invoice</th><th>Trucker</th><th>Consultant</th><th>Amount</th><th>Due</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {invoices.map((invoice) => (
                <React.Fragment key={invoice.id}>
                <tr>
                  <td><strong>{invoice.invoiceNumber}</strong><div className="text-small text-muted">{invoice.description}</div></td>
                  <td>{invoice.trucker.user.name}</td>
                  <td>{invoice.consultant.name}</td>
                  <td>{money(invoice.amountCents)}</td>
                  <td>{date(invoice.dueDate)}</td>
                  <td><StatusBadge value={invoice.status} /></td>
                  <td className="actions">
                    {["DRAFT", "PENDING_APPROVAL"].includes(invoice.status) ? (
                      <form action={approveInvoiceAction}>
                        <input type="hidden" name="invoiceId" value={invoice.id} />
                        <button className="btn btn-primary btn-sm">Approve & Send</button>
                      </form>
                    ) : null}
                    <a className="btn btn-secondary btn-sm" href={`/print/invoice/${invoice.id}`}>Preview / Download</a>
                  </td>
                </tr>
                {["DRAFT", "PENDING_APPROVAL"].includes(invoice.status) ? (
                  <tr key={`${invoice.id}-edit`}>
                    <td colSpan={7}>
                      <details>
                        <summary>Edit invoice details</summary>
                        <form action={updateInvoiceAction} className="invoice-admin-edit">
                          <input type="hidden" name="invoiceId" value={invoice.id} />
                          {invoice.items.map((item) => (
                            <fieldset key={item.id}>
                              <legend>{item.loadRef || item.description}</legend>
                              <div className="form-grid">
                                <div className="field"><label>Broker</label><input name={`broker_${item.id}`} defaultValue={item.broker || ""} /></div>
                                <div className="field"><label>Load amount (USD)</label><input name={`loadAmount_${item.id}`} type="number" min="0" step="0.01" defaultValue={(item.loadAmountCents ?? item.unitCents) / 100} required /></div>
                                <div className="field"><label>Dispatch %</label><input name={`percentage_${item.id}`} type="number" min="0" max="100" step="0.01" defaultValue={item.dispatchPercentage ?? 0} required /></div>
                                <div className="field"><label>Origin</label><input name={`origin_${item.id}`} defaultValue={item.origin || ""} /></div>
                                <div className="field"><label>Destination</label><input name={`destination_${item.id}`} defaultValue={item.destination || ""} /></div>
                              </div>
                            </fieldset>
                          ))}
                          <div className="form-grid">
                            <div className="field"><label>Due date</label><input name="dueDate" type="date" defaultValue={invoice.dueDate?.toISOString().slice(0, 10) || ""} /></div>
                            <div className="field"><label>Notes</label><input name="notes" defaultValue={invoice.notes || ""} /></div>
                          </div>
                          <button className="btn btn-primary btn-sm">Save & Recalculate</button>
                        </form>
                      </details>
                    </td>
                  </tr>
                ) : null}
              </React.Fragment>
              ))}
              {!invoices.length ? <tr><td colSpan={7}><div className="empty">No invoices.</div></td></tr> : null}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
