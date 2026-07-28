import Link from "next/link";
import { DispatchServiceAgreementDocument } from "@/components/dispatch-service-agreement-document";

export default function DispatchServiceAgreementPage() {
  return (
    <main className="public-legal-page">
      <div className="public-legal-actions print-hide">
        <Link className="btn btn-secondary" href="/signup">Back</Link>
      </div>
      <DispatchServiceAgreementDocument />
    </main>
  );
}
