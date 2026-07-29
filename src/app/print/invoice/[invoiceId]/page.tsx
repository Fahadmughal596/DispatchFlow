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
          <Image
            src="/images/union-enterprises-logo.png"
            alt="Union Enterprises"
            width={220}
            height={74}
            priority
          />
          <div className="invoice-title">
            <h1>INVOICE</h1>
            <p>DispatchFlow — Powered by Union Enterprises</p>
          </div>
        </header>

        <div className="invoice-reference-row">
          <dl>
            <div><dt>Invoice No.</dt><dd>{invoice.invoiceNumber}</dd></div>
            <div><dt>Invoice Date</dt><dd>{date(invoice.invoiceDate)}</dd></div>
            <div><dt>Due Date</dt><dd>{date(invoice.dueDate)}</dd></div>
          </dl>
        </div>

        <div className="invoice-parties">
          <div>
            <h2>Invoice For</h2>
            <strong>{invoice.trucker.companyName || invoice.trucker.user.name}</strong>
            <p>{invoice.trucker.user.name}</p>
            <p>{invoice.trucker.user.email}</p>
          </div>
          <div>
            <h2>Payable To</h2>
            <strong>{payableTo}</strong>
            <p>Dispatch services powered by DispatchFlow</p>
            <p>Reference: {invoice.invoiceNumber}</p>
          </div>
        </div>

        <table className="invoice-load-table">
          <thead>
            <tr>
              <th>Load Date</th>
              <th>Broker</th>
              <th>ST–ST</th>
              <th>Load Reference</th>
              <th>Gross Load Amount</th>
              <th>Dispatcher %</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.map((item) => (
              <tr key={item.id}>
                <td>{date(item.loadDate || invoice.invoiceDate)}</td>
                <td>{item.broker || "—"}</td>
                <td>{item.origin || "—"} – {item.destination || "—"}</td>
                <td>{item.loadRef || item.description}</td>
                <td>{money(item.loadAmountCents ?? item.unitCents)}</td>
                <td>{item.dispatchPercentage ?? percentage}%</td>
                <td>{money(item.totalCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="invoice-total-grid">
          <p className="invoice-thanks">Thank you for choosing Union Enterprises.</p>
          <dl className="invoice-totals">
            <div><dt>Gross Load Total</dt><dd>{money(invoice.items.reduce((sum, item) => sum + (item.loadAmountCents ?? item.unitCents), 0))}</dd></div>
            <div className="grand-total"><dt>Total Payable</dt><dd>{money(invoice.amountCents)}</dd></div>
          </dl>
        </div>

        <footer>
          <span>Union Enterprises</span>
          <span>DispatchFlow</span>
          <span>{invoice.invoiceNumber}</span>
        </footer>
      </section>
    </main>
  );
}
