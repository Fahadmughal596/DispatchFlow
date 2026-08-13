import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { PrintDocument } from "@/components/print-document";
import { DispatchServiceAgreementDocument } from "@/components/dispatch-service-agreement-document";
import { dateTime } from "@/lib/utils";

export default async function PrintSignupDispatchServiceAgreement({
  params
}: {
  params: Promise<{ acceptanceId: string }>;
}) {
  const currentUser = await requireUser();
  const { acceptanceId } = await params;
  const id = Number(acceptanceId);
  if (!Number.isInteger(id)) notFound();

  const acceptance = await db.agreementAcceptance.findUnique({
    where: { id },
    include: { user: { include: { truckerProfile: true } } }
  });
  if (!acceptance || !acceptance.user.truckerProfile) notFound();

  const allowed = currentUser.role === "SUPER_ADMIN" || acceptance.userId === currentUser.id;
  if (!allowed) notFound();

  return (
    <PrintDocument title="Signup Acceptance Certificate" subtitle={`Version ${acceptance.version}`}>
      <div style={{ marginBottom: 28 }}>
        <table>
          <tbody>
            <tr><th>Carrier / account name</th><td>{acceptance.user.name}</td></tr>
            <tr><th>Acceptance certificate</th><td>{acceptance.acceptanceCode}</td></tr>
            <tr><th>Agreement version</th><td>{acceptance.version}</td></tr>
            <tr><th>Accepted date and time</th><td>{dateTime(acceptance.acceptedAt)}</td></tr>
            <tr><th>IP address</th><td>{acceptance.ipAddress || "Not available"}</td></tr>
            <tr><th>Device / user agent</th><td style={{ wordBreak: "break-word" }}>{acceptance.userAgent || "Not available"}</td></tr>
          </tbody>
        </table>
      </div>
      <DispatchServiceAgreementDocument />
    </PrintDocument>
  );
}
