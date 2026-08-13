"use client";

import { useState } from "react";
import { resetDispatcherPasswordAction } from "@/actions/admin";

export function DispatcherPasswordForm({ userId }: { userId: number }) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <details className="dispatcher-password-details">
      <summary className="btn btn-secondary btn-sm">
        Reset Password
      </summary>

      <form
        action={resetDispatcherPasswordAction}
        className="dispatcher-control-form"
        style={{ marginTop: "1rem" }}
      >
        <input type="hidden" name="userId" value={userId} />

        <div className="field">
          <label>New password</label>
          <input
            name="password"
            type={showPassword ? "text" : "password"}
            minLength={8}
            autoComplete="new-password"
            required
          />
        </div>

        <div className="field">
          <label>Confirm password</label>
          <input
            name="confirmPassword"
            type={showPassword ? "text" : "password"}
            minLength={8}
            autoComplete="new-password"
            required
          />
        </div>

        <label
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
            marginBottom: "0.75rem"
          }}
        >
          <input
            type="checkbox"
            checked={showPassword}
            onChange={(event) => setShowPassword(event.target.checked)}
          />
          Show passwords
        </label>

        <label
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
            marginBottom: "1rem"
          }}
        >
          <input
            type="checkbox"
            name="revokeSessions"
            defaultChecked
          />
          Sign out dispatcher from all existing sessions
        </label>

        <small style={{ display: "block", marginBottom: "0.75rem" }}>
          Minimum 8 characters with uppercase, lowercase, and a number.
        </small>

        <button className="btn btn-primary" type="submit">
          Update Password
        </button>
      </form>
    </details>
  );
}
