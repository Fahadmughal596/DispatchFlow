"use client";

import Link from "next/link";

const validationMessage = "You must accept the Dispatch Service Agreement to create a trucker account.";

export function SignupDispatchServiceAgreementCheckbox() {
  return (
    <label className="checkbox auth-policy-checkbox">
      <input
        name="dispatchServiceAgreementAccepted"
        type="checkbox"
        required
        aria-describedby="dispatch-service-agreement-help"
        onInvalid={(event) => event.currentTarget.setCustomValidity(validationMessage)}
        onInput={(event) => event.currentTarget.setCustomValidity("")}
      />
      <span id="dispatch-service-agreement-help">
        I have read, understood, and agree to the{" "}
        <Link className="link" href="/dispatch-service-agreement" target="_blank">
          Dispatch Service Agreement
        </Link>
        . I confirm that I am authorized to act for the motor carrier associated with this account and that my electronic acceptance creates a legally binding agreement with Union Enterprises Pakistan.
      </span>
    </label>
  );
}
