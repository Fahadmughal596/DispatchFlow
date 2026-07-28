import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { StatCard } from "@/components/stat-card";
import { money } from "@/lib/utils";
import { PresenceIndicator } from "@/components/presence-indicator";

export default async function AdminDashboard() {
  await requireRole("SUPER_ADMIN");

  const [
    users,
    leads,
    consultants,
    activeClients,
    invoices,
    payments,
    revenue,
    dispatcherRevenue
  ] = await Promise.all([
    db.user.count(),
    db.lead.count(),
    db.user.count({ where: { role: "CONSULTANT_DISPATCHER" } }),
    db.truckerProfile.count({ where: { accountStatus: "ACTIVE" } }),
    db.invoice.count(),
    db.payment.count({ where: { status: "SUCCEEDED" } }),
    db.payment.aggregate({
      where: { status: "SUCCEEDED" },
      _sum: { companyNetCents: true }
    }),
    db.user.findMany({
      where: { role: "CONSULTANT_DISPATCHER" },
      select: {
        id: true,
        name: true,
        email: true,
        createdInvoices: {
          where: {
            status: "PAID",
            payment: { is: { status: "SUCCEEDED" } }
          },
          select: {
            payment: {
              select: {
                amountCents: true,
                dispatcherCommissionCents: true
              }
            }
          }
        }
      },
      orderBy: { name: "asc" }
    })
  ]);

  const statusGroups = await db.lead.groupBy({
    by: ["currentStatus"],
    _count: { _all: true }
  });

  const dispatcherRows = dispatcherRevenue.map((dispatcher) => ({
    ...dispatcher,
    collectedCents: dispatcher.createdInvoices.reduce(
      (sum, invoice) => sum + (invoice.payment?.amountCents || 0),
      0
    ),
    commissionCents: dispatcher.createdInvoices.reduce(
      (sum, invoice) =>
        sum + (invoice.payment?.dispatcherCommissionCents || 0),
      0
    )
  }));

  const chartMaximum = Math.max(
    1,
    ...dispatcherRows.flatMap((item) => [
      item.collectedCents,
      item.commissionCents
    ])
  );

  const barHeight = (amount: number) => {
    if (amount <= 0) return 0;
    return Math.max(4, (amount / chartMaximum) * 100);
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Super Admin Dashboard</h1>
          <p>Global portal control, reporting and audit.</p>
        </div>
      </div>

      <div className="grid grid-4" style={{ marginBottom: 18 }}>
        <StatCard label="All users" value={users} />
        <StatCard label="Consultants / Dispatchers" value={consultants} />
        <StatCard label="All leads" value={leads} />
        <StatCard label="Active clients" value={activeClients} />
        <StatCard label="Invoices" value={invoices} />
        <StatCard label="Successful payments" value={payments} />
        <StatCard
          label="Company net"
          value={money(revenue._sum.companyNetCents || 0)}
        />
        <StatCard label="System status" value="Online" foot="MySQL + Next.js" />
      </div>

      <div className="card dispatcher-revenue-card">
        <div className="card-title dispatcher-chart-heading">
          <div>
            <h2>Dispatcher Revenue</h2>
            <p>
              Paid and successfully collected revenue with dispatcher
              commission.
            </p>
          </div>

          <div className="dispatcher-chart-legend">
            <span>
              <i className="legend-collected" />
              Collected
            </span>
            <span>
              <i className="legend-commission" />
              Commission
            </span>
          </div>
        </div>

        {dispatcherRows.length ? (
          <div className="dispatcher-chart-scroll">
            <div
              className="dispatcher-chart"
              style={{
                minWidth: `${Math.max(680, dispatcherRows.length * 150)}px`
              }}
            >
              <div className="dispatcher-chart-y-axis">
                <span>{money(chartMaximum)}</span>
                <span>{money(Math.round(chartMaximum / 2))}</span>
                <span>{money(0)}</span>
              </div>

              <div className="dispatcher-chart-plot">
                <div className="dispatcher-chart-gridline gridline-top" />
                <div className="dispatcher-chart-gridline gridline-middle" />
                <div className="dispatcher-chart-gridline gridline-bottom" />

                <div className="dispatcher-chart-columns">
                  {dispatcherRows.map((dispatcher) => (
                    <div
                      className="dispatcher-chart-column"
                      key={dispatcher.id}
                    >
                      <div className="dispatcher-chart-bars">
                        <div
                          className="dispatcher-vertical-bar collected-bar"
                          style={{
                            height: `${barHeight(
                              dispatcher.collectedCents
                            )}%`
                          }}
                          title={`Collected: ${money(
                            dispatcher.collectedCents
                          )}`}
                        >
                          <span>{money(dispatcher.collectedCents)}</span>
                        </div>

                        <div
                          className="dispatcher-vertical-bar commission-bar"
                          style={{
                            height: `${barHeight(
                              dispatcher.commissionCents
                            )}%`
                          }}
                          title={`Commission: ${money(
                            dispatcher.commissionCents
                          )}`}
                        >
                          <span>{money(dispatcher.commissionCents)}</span>
                        </div>
                      </div>

                      <div className="dispatcher-chart-label">
                        <strong>{dispatcher.name}</strong>
                        <span>{dispatcher.email}</span>
                        <PresenceIndicator
                          userId={dispatcher.id}
                          compact
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="empty">No dispatchers found.</div>
        )}
      </div>

      <div className="card">
        <div className="card-title">
          <div>
            <h2>Lead funnel</h2>
            <p>Clean V1 status sequence.</p>
          </div>
        </div>

        <div className="grid grid-4">
          {statusGroups.map((group) => (
            <div className="metric" key={group.currentStatus}>
              <strong>{group._count._all}</strong>
              <span>{group.currentStatus.replaceAll("_", " ")}</span>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
