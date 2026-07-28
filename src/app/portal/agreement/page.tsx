import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { dateTime } from "@/lib/utils";
import Link from "next/link";

export default async function AgreementPage() {
  const user = await requireRole("TRUCKER");
  const agreements = await db.agreement.findMany({
    where: { truckerId: user.truckerProfile!.id },
    include: { invoice: true },
    orderBy: { signedAt: "desc" }
  });
  const signupAcceptance = await db.agreementAcceptance.findUnique({
    where: {
      userId_agreementType_version: {
        userId: user.id,
        agreementType: "DISPATCH_SERVICE",
        version: "1.0"
      }
    }
  });

  return (
    <>
      <div className="page-header"><div><h1>Agreements</h1><p>Your Dispatch Service Agreement and first-payment agreement records.</p></div><Link className="btn btn-secondary" href="/dispatch-service-agreement">View Current Agreement</Link></div>
      <div className="card" style={{ marginBottom: 18 }}>
        <div className="card-title"><div><h2>Signup Dispatch Service Agreement</h2><p>Your electronic acceptance created during trucker signup.</p></div>{signupAcceptance ? <Link className="btn btn-secondary btn-sm" href={`/print/dispatch-service-agreement/${signupAcceptance.id}`}>View / Print</Link> : null}</div>
        {signupAcceptance ? (
          <div className="detail-list">
            <div className="detail"><span>Signer / account</span><strong>{user.name}</strong></div>
            <div className="detail"><span>Version</span><strong>{signupAcceptance.version}</strong></div>
            <div className="detail"><span>Accepted</span><strong>{dateTime(signupAcceptance.acceptedAt)}</strong></div>
            <div className="detail"><span>Acceptance certificate</span><strong>{signupAcceptance.acceptanceCode}</strong></div>
          </div>
        ) : <div className="empty">No signup agreement acceptance record is available for this account.</div>}
      </div>
      <div className="page-header" style={{ marginBottom: 14 }}><div><h2 style={{ margin: 0, fontSize: 20 }}>First-payment agreement history</h2><p>Invoice-linked agreement records are retained separately.</p></div></div>
      <div className="card">
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Version</th><th>Signer</th><th>Invoice</th><th>Signed</th><th>Acceptance</th><th>Action</th></tr></thead>
            <tbody>
              {agreements.map((agreement) => (
                <tr key={agreement.id}>
                  <td>{agreement.version}</td>
                  <td>{agreement.signerName}</td>
                  <td>{agreement.invoice.invoiceNumber}</td>
                  <td>{dateTime(agreement.signedAt)}</td>
                  <td>{agreement.acceptanceCode}</td>
                  <td><a className="btn btn-secondary btn-sm" href={`/print/agreement/${agreement.id}`}>Print</a></td>
                </tr>
              ))}
              {!agreements.length ? <tr><td colSpan={6}><div className="empty">No invoice-linked agreement records are available.</div></td></tr> : null}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
