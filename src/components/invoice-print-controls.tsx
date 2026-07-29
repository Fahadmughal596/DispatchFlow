"use client";

export function InvoicePrintControls({ backHref }: { backHref: string }) {
  return (
    <div className="invoice-toolbar print-hide">
      <a href={backHref} className="invoice-back">Back</a>
      <button
        type="button"
        className="invoice-download"
        onClick={() => window.print()}
      >
        Download / Save PDF
      </button>
    </div>
  );
}
