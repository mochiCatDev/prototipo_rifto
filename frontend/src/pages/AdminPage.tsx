import { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faChartLine,
  faListCheck,
  faCircleXmark,
} from "@fortawesome/free-solid-svg-icons";
import { ApiError, riftoApi } from "../services/api";
import type { AdminDashboardStats } from "../types/rifto";
import { useAuth } from "../context/AuthContext";

export function AdminPage() {
  const { token, isAuthenticated } = useAuth();
  const location = useLocation();

  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [orders, setOrders] = useState<Record<string, unknown>[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;

    let active = true;
    setIsLoading(true);
    setErrorMessage(null);

    Promise.all([
      riftoApi.getAdminDashboard(token),
      riftoApi.getAdminOrders(token),
    ])
      .then(([dashData, ordersData]) => {
        if (!active) return;
        setStats(dashData);

        const list = Array.isArray(ordersData)
          ? ordersData
          : ordersData &&
              typeof ordersData === "object" &&
              Array.isArray((ordersData as Record<string, unknown>).orders)
            ? ((ordersData as Record<string, unknown>).orders as unknown[])
            : [];

        setOrders(
          list.filter((item): item is Record<string, unknown> =>
            Boolean(item && typeof item === "object"),
          ),
        );
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError) {
          setErrorMessage(err.message);
        } else {
          setErrorMessage(
            "No fue posible cargar la información administrativa.",
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  const statEntries = Object.entries(stats ?? {}).filter(
    ([, val]) => typeof val === "number" || typeof val === "string",
  );

  return (
    <div className="container section-block">
      <div className="card">
        <div className="rifto-admin__head">
          <span className="rifto-admin__icon">
            <FontAwesomeIcon icon={faChartLine} />
          </span>
          <div>
            <h1 className="rifto-admin__title">Panel de administración</h1>
            <p className="rifto-admin__subtitle">
              Resumen operativo de boletos, recaudación y órdenes registradas.
            </p>
          </div>
        </div>

        {errorMessage && (
          <div className="alert alert--error rifto-admin__alert" role="alert">
            <FontAwesomeIcon icon={faCircleXmark} />
            <span>{errorMessage}</span>
          </div>
        )}

        {isLoading ? (
          <p className="rifto-admin__muted">Cargando métricas y órdenes...</p>
        ) : (
          <>
            {statEntries.length > 0 && (
              <div className="rifto-stats-grid">
                {statEntries.map(([key, value]) => (
                  <div key={key} className="rifto-stat-card">
                    <span className="rifto-stat-card__label">
                      {key.replaceAll("_", " ")}
                    </span>
                    <strong className="rifto-stat-card__value">
                      {String(value)}
                    </strong>
                  </div>
                ))}
              </div>
            )}

            <div className="rifto-orders-section">
              <div className="rifto-orders-section__head">
                <FontAwesomeIcon icon={faListCheck} />
                <h2>Órdenes recientes ({orders.length})</h2>
              </div>

              {orders.length === 0 ? (
                <p className="rifto-admin__muted">
                  No hay órdenes registradas todavía.
                </p>
              ) : (
                <div className="rifto-table-wrap">
                  <table className="rifto-table">
                    <thead>
                      <tr>
                        <th>Comprobante</th>
                        <th>Participante</th>
                        <th>Estado</th>
                        <th>Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.map((order, idx) => (
                        <tr key={String(order.id ?? order.receipt_code ?? idx)}>
                          <td className="rifto-mono">
                            {String(order.receipt_code ?? "—")}
                          </td>
                          <td>
                            {String(
                              order.buyer_name ?? order.buyer_email ?? "—",
                            )}
                          </td>
                          <td>{String(order.payment_status ?? "—")}</td>
                          <td>${Number(order.total_amount ?? 0).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <style>{`
        .rifto-admin__head {
          display: flex;
          align-items: center;
          gap: 14px;
          margin-bottom: 22px;
        }

        .rifto-admin__icon {
          width: 46px;
          height: 46px;
          border-radius: var(--radius-sm);
          background-color: var(--accent-primary-soft);
          color: var(--accent-primary-hover);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 1.2rem;
          flex-shrink: 0;
        }

        .rifto-admin__title {
          margin: 0;
          font-size: 1.45rem;
          font-weight: 800;
        }

        .rifto-admin__subtitle {
          margin: 3px 0 0;
          font-size: 0.92rem;
          color: var(--text-secondary);
        }

        .rifto-admin__alert,
        .rifto-orders-section {
          margin-top: 18px;
        }

        .rifto-admin__muted {
          color: var(--text-secondary);
          font-size: 0.92rem;
        }

        .rifto-stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
          gap: 14px;
          margin-bottom: 24px;
        }

        .rifto-stat-card {
          background-color: var(--bg-subtle);
          border: 1px solid var(--border-light);
          border-radius: var(--radius-md);
          padding: 16px;
        }

        .rifto-stat-card__label {
          display: block;
          font-size: 0.8rem;
          text-transform: capitalize;
          color: var(--text-secondary);
          margin-bottom: 6px;
        }

        .rifto-stat-card__value {
          font-size: 1.35rem;
          font-weight: 800;
          color: var(--text-primary);
        }

        .rifto-orders-section__head {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 12px;
        }

        .rifto-orders-section__head h2 {
          margin: 0;
          font-size: 1.15rem;
          font-weight: 700;
        }

        .rifto-table-wrap {
          overflow-x: auto;
          border: 1px solid var(--border-light);
          border-radius: var(--radius-md);
        }

        .rifto-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 0.92rem;
        }

        .rifto-table th,
        .rifto-table td {
          padding: 12px 14px;
          text-align: left;
          border-bottom: 1px solid var(--border-light);
        }

        .rifto-table th {
          background-color: var(--bg-subtle);
          font-weight: 700;
          color: var(--text-secondary);
        }

        .rifto-table tbody tr:last-child td {
          border-bottom: none;
        }

        .rifto-mono {
          font-family: var(--font-mono);
          font-weight: 700;
        }
      `}</style>
    </div>
  );
}
