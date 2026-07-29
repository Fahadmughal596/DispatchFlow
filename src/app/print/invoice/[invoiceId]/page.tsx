import { notFound } from "next/navigation";
import Image from "next/image";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { InvoicePrintControls } from "@/components/invoice-print-controls";
import { date, money } from "@/lib/utils";

export default async function PrintInvoice({
  params
}: {
  params: Promise<{ invoiceId: string }>;
}) {
  const user = await requireUser();
  const { invoiceId } = await params;
  const invoice = await db.invoice.findUnique({
    where: { id: Number(invoiceId) },
    include: {
      trucker: { include: { user: true } },
      consultant: true,
      items: true
    }
  });
  if (!invoice) notFound();

  const allowed =
    user.role === "SUPER_ADMIN" ||
    (user.role === "TRUCKER" && invoice.trucker.userId === user.id) ||
    (user.role === "CONSULTANT_DISPATCHER" && invoice.consultantId === user.id);
  if (!allowed) notFound();

  const percentage =
    invoice.items.find((item) => item.dispatchPercentage != null)
      ?.dispatchPercentage ??
    (invoice.trucker.selectedCommissionBps ?? 500) / 100;
  const payableTo = "Union Enterprises";
  const backHref =
    user.role === "SUPER_ADMIN"
      ? "/super-admin/invoices"
      : user.role === "CONSULTANT_DISPATCHER"
        ? "/consultant/invoices"
        : "/portal/invoices";

  return (
    <main className="invoice-document">
      <InvoicePrintControls backHref={backHref} />

      <section className="invoice-paper">
        <header className="invoice-brand">
          <div>
            <h1>Union Enterprises</h1>
            <p>Professional Dispatch Services</p>
            <p>DispatchFlow — Powered by Union Enterprises</p>
          </div>
          <Image
            src="/images/union-enterprises-logo.png"
            alt="Union Enterprises Pakistan"
            width={260}
            height={88}
            priority
          />
        </header>

        <div className="invoice-meta-grid">
          <div>
            <h2>INVOICE</h2>
            <dl>
              <div><dt>Invoice #:</dt><dd>{invoice.invoiceNumber}</dd></div>
              <div><dt>Invoice date:</dt><dd>{date(invoice.invoiceDate)}</dd></div>
              <div><dt>Due date:</dt><dd>{date(invoice.dueDate)}</dd></div>
              <div><dt>Status:</dt><dd>{invoice.status.replaceAll("_", " ")}</dd></div>
            </dl>
          </div>
          <div className="invoice-bill-to">
            <span>BILL TO</span>
            <strong>{invoice.trucker.companyName || invoice.trucker.user.name}</strong>
            <p>{invoice.trucker.user.name}</p>
            <p>{invoice.trucker.user.email}</p>
          </div>
        </div>

        <table className="invoice-load-table">
          <thead>
            <tr>
              <th>LOAD #</th>
              <th>DATE</th>
              <th>BROKER</th>
              <th>ORIGIN</th>
              <th>DESTINATION</th>
              <th>LOAD AMOUNT</th>
              <th>DISPATCH FEE</th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.map((item) => (
              <tr key={item.id}>
                <td>{item.loadRef || item.description}</td>
                <td>{date(item.loadDate || invoice.invoiceDate)}</td>
                <td>{item.broker || "—"}</td>
                <td>{item.origin || "—"}</td>
                <td>{item.destination || "—"}</td>
                <td>{money(item.loadAmountCents ?? item.unitCents)}</td>
                <td>{money(item.totalCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="invoice-total-grid">
          <div className="invoice-notes">
            <strong>Notes</strong>
            <p>{invoice.notes || "Thank you for choosing Union Enterprises."}</p>
          </div>
          <dl className="invoice-totals">
            <div><dt>Total Load Amount</dt><dd>{money(invoice.items.reduce((sum, item) => sum + (item.loadAmountCents ?? item.unitCents), 0))}</dd></div>
            <div><dt>Dispatch Percentage</dt><dd>{percentage}%</dd></div>
            <div className="grand-total"><dt>TOTAL DUE</dt><dd>{money(invoice.amountCents)}</dd></div>
          </dl>
        </div>

        <section className="invoice-payable">
          <h3>PAYABLE TO</h3>
          <div>
            <p><strong>{payableTo}</strong><br />Dispatch services powered by DispatchFlow</p>
            <p><strong>Invoice Reference</strong><br />{invoice.invoiceNumber}</p>
            <p><strong>Account</strong><br />Payment instructions provided in portal</p>
          </div>
        </section>

        <footer>
          <strong>Union Enterprises</strong>
          <span>DispatchFlow</span>
          <span>{invoice.consultant.name}</span>
        </footer>
      </section>
    </main>
  );
}
