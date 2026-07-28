import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { dateTime } from "@/lib/utils";

export default async function AdminAgreementAcceptancesPage() {
  await requireRole("SUPER_ADMIN");
  const acceptances = await db.agreementAcceptance.findMany({
    where: { agreementType: "DISPATCH_SERVICE" },
    include: { user: { include: { truckerProfile: true } } },
    orderBy: { acceptedAt: "desc" }
  });

  return (
    <>
      <div className="page-header"><div><h1>Dispatch Service Agreements</h1><p>Trucker signup acceptance certificates and compliance details.</p></div></div>
      <div className="card"><div className="table-wrap"><table className="table"><thead><tr><th>Carrier / account</th><th>Version</th><th>Accepted</th><th>Certificate</th><th>Action</th></tr></thead><tbody>
        {acceptances.map((acceptance) => <tr key={acceptance.id}><td><strong>{acceptance.user.name}</strong><div className="text-small text-muted">{acceptance.user.email}</div></td><td>{acceptance.version}</td><td>{dateTime(acceptance.acceptedAt)}</td><td>{acceptance.acceptanceCode}</td><td><Link className="btn btn-secondary btn-sm" href={`/print/dispatch-service-agreement/${acceptance.id}`}>View / Print</Link></td></tr>)}
        {!acceptances.length ? <tr><td colSpan={5}><div className="empty">No trucker signup acceptance records are available.</div></td></tr> : null}
      </tbody></table></div></div>
    </>
  );
}
