"use client";

import { useActionState, useEffect, useState } from "react";
import {
  saveTruckerContactAction,
  type TruckerContactState
} from "@/actions/profile";

const REMINDER_DELAY_MS = 30_000;
const initialState: TruckerContactState = { success: false };

export function TruckerContactPopup({
  name,
  phone,
  required
}: {
  name: string;
  phone: string | null;
  required: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    saveTruckerContactAction,
    initialState
  );
  const [open, setOpen] = useState(required);
  const [reminderKey, setReminderKey] = useState(0);

  useEffect(() => {
    if (!required || state.success || open) return;
    const reminder = window.setTimeout(() => {
      setOpen(true);
      setReminderKey((value) => value + 1);
    }, REMINDER_DELAY_MS);
    return () => window.clearTimeout(reminder);
  }, [open, required, state.success, reminderKey]);

  useEffect(() => {
    if (state.success) setOpen(false);
  }, [state.success]);

  if (!required || state.success || !open) return null;

  return (
    <div className="contact-reminder-backdrop" role="dialog" aria-modal="true" aria-labelledby="contact-reminder-title">
      <style>{`
        .contact-reminder-backdrop{position:fixed;inset:0;z-index:220;display:grid;place-items:center;padding:20px;background:rgba(1,8,22,.78);backdrop-filter:blur(10px)}
        .contact-reminder-card{position:relative;width:min(480px,100%);padding:34px;border:1px solid rgba(60,198,234,.3);border-radius:26px;background:radial-gradient(circle at 50% 0,rgba(156,54,190,.18),transparent 38%),linear-gradient(160deg,#0b2350,#06142f 72%);box-shadow:0 30px 100px rgba(0,0,0,.58);text-align:center}
        .contact-reminder-close{position:absolute;right:15px;top:14px;width:38px;height:38px;border:1px solid rgba(255,255,255,.12);border-radius:11px;background:rgba(255,255,255,.055);color:#fff;font-size:25px;line-height:1;cursor:pointer}
        .contact-reminder-icon{display:grid;place-items:center;width:68px;height:68px;margin:0 auto 17px;border:1px solid rgba(60,198,234,.32);border-radius:21px;background:linear-gradient(145deg,rgba(156,54,190,.35),rgba(60,198,234,.18));color:#75dcf4;box-shadow:0 12px 35px rgba(60,198,234,.12)}
        .contact-reminder-icon svg{width:34px;height:34px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
        .contact-reminder-kicker{color:#75dcf4;font-size:11px;font-weight:850;letter-spacing:.13em;text-transform:uppercase}
        .contact-reminder-card h2{margin:9px 0 8px;font-size:30px;letter-spacing:-.035em}
        .contact-reminder-card>p{max-width:390px;margin:0 auto 22px;color:#aebbd0;font-size:14px;line-height:1.65}
        .contact-reminder-form{display:grid;gap:14px;text-align:left}
        .contact-reminder-form .field label{color:#dce8f9}
        .contact-reminder-submit{width:100%;min-height:48px;margin-top:2px}
        .contact-reminder-later{margin:15px auto 4px;border:0;background:transparent;color:#9fb0c8;font-size:13px;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
        .contact-reminder-card>small{display:block;color:#7587a3;font-size:11px}
        @media(max-width:560px){.contact-reminder-backdrop{padding:12px}.contact-reminder-card{padding:28px 18px 23px;border-radius:21px}.contact-reminder-card h2{font-size:25px}.contact-reminder-icon{width:60px;height:60px}}
      `}</style>
      <section className="contact-reminder-card">
        <button
          type="button"
          className="contact-reminder-close"
          aria-label="Complete later"
          onClick={() => setOpen(false)}
        >
          &times;
        </button>

        <div className="contact-reminder-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path d="M8 3.5h8A2.5 2.5 0 0 1 18.5 6v12A2.5 2.5 0 0 1 16 20.5H8A2.5 2.5 0 0 1 5.5 18V6A2.5 2.5 0 0 1 8 3.5Z" />
            <path d="M9.5 6.5h5M10.5 17.5h3" />
          </svg>
        </div>

        <span className="contact-reminder-kicker">Stay connected</span>
        <h2 id="contact-reminder-title">How can we reach you?</h2>
        <p>
          Share your name and phone number so your dispatcher can contact you
          quickly about loads and important updates.
        </p>

        {state.error ? <div className="alert alert-error">{state.error}</div> : null}

        <form action={formAction} className="contact-reminder-form">
          <div className="field">
            <label htmlFor="contact-reminder-name">Full name</label>
            <input
              id="contact-reminder-name"
              name="name"
              defaultValue={name}
              autoComplete="name"
              placeholder="Enter your full name"
              minLength={2}
              maxLength={120}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="contact-reminder-phone">Phone number</label>
            <input
              id="contact-reminder-phone"
              name="phone"
              defaultValue={phone || ""}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="+1 (555) 000-0000"
              minLength={5}
              maxLength={40}
              required
            />
          </div>

          <button className="btn btn-primary contact-reminder-submit" disabled={pending}>
            {pending ? "Saving..." : "Save contact details"}
          </button>
        </form>

        <button type="button" className="contact-reminder-later" onClick={() => setOpen(false)}>
          I will do this later
        </button>
        <small>This reminder will appear again in 30 seconds until completed.</small>
      </section>
    </div>
  );
}
