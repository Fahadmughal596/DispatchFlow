export function BrandLogo({ label }: { label?: string }) {
  return (
    <>
      <span className="dispatchflow-logo-mark" aria-hidden="true">
        <span className="dispatchflow-logo-wing" />
        <span className="dispatchflow-logo-road" />
      </span>
      <span className="dispatchflow-wordmark">
        Prime Union <span>Trucking</span>
        {label ? <small>{label}</small> : null}
      </span>
    </>
  );
}
