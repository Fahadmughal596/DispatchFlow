import {
  DISPATCH_SERVICE_AGREEMENT_EFFECTIVE_DATE,
  DISPATCH_SERVICE_AGREEMENT_PROVIDER,
  DISPATCH_SERVICE_AGREEMENT_SUBTITLE,
  DISPATCH_SERVICE_AGREEMENT_TITLE,
  DISPATCH_SERVICE_AGREEMENT_VERSION,
  dispatchServiceAgreementSections
} from "@/content/dispatch-service-agreement";

export function DispatchServiceAgreementDocument() {
  return (
    <article className="agreement-document">
      <header className="agreement-document-header">
        <p className="agreement-provider">{DISPATCH_SERVICE_AGREEMENT_PROVIDER}</p>
        <h1>{DISPATCH_SERVICE_AGREEMENT_TITLE}</h1>
        <p className="agreement-subtitle">{DISPATCH_SERVICE_AGREEMENT_SUBTITLE}</p>
        <div className="agreement-meta">
          <span>Version {DISPATCH_SERVICE_AGREEMENT_VERSION}</span>
          <span>Effective date: {DISPATCH_SERVICE_AGREEMENT_EFFECTIVE_DATE}</span>
        </div>
      </header>
      <div className="agreement-sections">
        {dispatchServiceAgreementSections.map((section) => (
          <section key={section.heading}>
            <h2>{section.heading}</h2>
            <p>{section.body}</p>
          </section>
        ))}
      </div>
    </article>
  );
}
