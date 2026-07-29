import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { createInvoiceAction } from "@/actions/invoices";
import { Flash } from "@/components/flash";
import { StatusBadge } from "@/components/status-badge";
import { date, money } from "@/lib/utils";

export default async function ConsultantInvoicesPage({
  searchParams
}: {
  searchParams: Promise<{ success?: string; error?: string }>;
}) {
  const user = await requireRole("CONSULTANT_DISPATCHER");
  const query = await searchParams;
  const [truckers, invoices] = await Promise.all([
    db.truckerProfile.findMany({
      where: { assignedConsultantId: user.id },
      include: {
        user: true,
        loads: {
          where: { status: { not: "CANCELLED" } },
          orderBy: { createdAt: "desc" }
        }
      },
      orderBy: { createdAt: "desc" }
    }),
    db.invoice.findMany({
      where: { consultantId: user.id },
      include: { trucker: { include: { user: true } } },
      orderBy: { createdAt: "desc" }
    })
  ]);

  return (
    <>
      <div className="page-header"><div><h1>Invoices</h1><p>Create drafts for assigned truckers and track admin approval and payment.</p></div></div>
      <Flash success={query.success} error={query.error} />

      <div className="grid grid-2">
        <div className="card">
          <div className="card-title"><div><h2>Create Invoice Draft</h2><p>Submitted to Super Admin for approval.</p></div></div>
          <form action={createInvoiceAction}>
            <div className="field">
              <label>Assigned trucker</label>
              <select name="truckerId" required>
                <option value="">Select trucker</option>
                {truckers.map((trucker) => (
                  <option value={trucker.id} key={trucker.id}>{trucker.user.name} {trucker.companyName ? `— ${trucker.companyName}` : ""}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Select loads</label>
              <div className="invoice-load-picker">
                {truckers.flatMap((trucker) =>
                  trucker.loads.map((load) => (
                    <label className="invoice-load-option" key={load.id}>
                      <input type="checkbox" name="loadIds" value={load.id} />
                      <span>
                        <strong>{load.loadRef}</strong> — {trucker.user.name}
                        <small>{load.pickupLocation} → {load.deliveryLocation} · {money(load.rateCents)}</small>
                      </span>
                    </label>
                  ))
                )}
              </div>
              <p className="text-small text-muted">Select only loads belonging to the trucker chosen above. The dispatch fee is calculated automatically.</p>
            </div>
            <div className="field"><label>Due date</label><input name="dueDate" type="date" /></div>
            <div className="field"><label>Notes</label><textarea name="notes" /></div>
            <button className="btn btn-primary">Submit Invoice Draft</button>
          </form>
        </div>

        <div className="card">
          <div className="card-title"><div><h2>Invoice History</h2><p>Your assigned trucker invoices.</p></div></div>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Invoice</th><th>Trucker</th><th>Amount</th><th>Due</th><th>Status</th></tr></thead>
              <tbody>
                {invoices.map((invoice) => (
                  <tr key={invoice.id}>
                    <td><strong>{invoice.invoiceNumber}</strong><div><a href={`/print/invoice/${invoice.id}`}>View / Download</a></div></td>
                    <td>{invoice.trucker.user.name}</td>
                    <td>{money(invoice.amountCents)}</td>
                    <td>{date(invoice.dueDate)}</td>
                    <td><StatusBadge value={invoice.status} /></td>
                  </tr>
                ))}
                {!invoices.length ? <tr><td colSpan={5}><div className="empty">No invoices.</div></td></tr> : null}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
