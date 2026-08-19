import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="auth-page">
      <div className="auth-shell">
        <aside className="auth-aside">
          <Link className="brand" href="/">
            <BrandLogo label="SECURE PORTAL ACCESS" />
          </Link>
          <div>
            <h2>Three portals.<br />One controlled workflow.</h2>
            <p className="text-muted">Trucker, Consultant / Dispatcher and Super Admin access share one secure MySQL backend.</p>
          </div>
          <small className="text-muted">Union Enterprises</small>
        </aside>
        <section className="auth-main">{children}</section>
      </div>
    </main>
  );
}
