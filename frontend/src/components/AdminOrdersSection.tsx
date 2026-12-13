import { useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faListCheck,
  faMagnifyingGlass,
  faReceipt,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import type { Raffle } from "../types/rifto";

interface AdminOrdersSectionProps {
  orders: Record<string, unknown>[];
  raffles: Raffle[];
  isLoading: boolean;
  errorMessage: string | null;
}

type OrderStatusFilter = "all" | "approved" | "rejected";
type OrderDateFilter = "all" | "today" | "7days" | "30days";

const ORDERS_PER_PAGE = 15;

function getString(
  order: Record<string, unknown>,
  key: string,
  fallback = "—",
): string {
  const value = order[key];
  return value === undefined || value === null || value === ""
    ? fallback
    : String(value);
}

function getAssignedTickets(order: Record<string, unknown>): string[] {
  return Array.isArray(order.assigned_tickets)
    ? order.assigned_tickets.map(String)
    : [];
}

export function AdminOrdersSection({
  orders,
  raffles,
  isLoading,
  errorMessage,
}: AdminOrdersSectionProps) {
  const [search, setSearch] = useState("");
  const [raffleFilter, setRaffleFilter] = useState("all");
  const [statusFilter, setStatusFilter] =
    useState<OrderStatusFilter>("all");
  const [dateFilter, setDateFilter] = useState<OrderDateFilter>("all");
  const [page, setPage] = useState(1);
  const [selectedOrder, setSelectedOrder] =
    useState<Record<string, unknown> | null>(null);

  const filteredOrders = useMemo(() => {
    const cleanSearch = search.trim().toLowerCase();
    const startDate = new Date();

    if (dateFilter === "today") {
      startDate.setHours(0, 0, 0, 0);
    } else if (dateFilter === "7days") {
      startDate.setDate(startDate.getDate() - 7);
    } else if (dateFilter === "30days") {
      startDate.setDate(startDate.getDate() - 30);
    }

    return orders.filter((order) => {
      if (
        raffleFilter !== "all" &&
        Number(order.raffle_id) !== Number(raffleFilter)
      ) {
        return false;
      }
      if (
        statusFilter !== "all" &&
        getString(order, "payment_status") !== statusFilter
      ) {
        return false;
      }
      if (dateFilter !== "all") {
        const createdAt = new Date(getString(order, "created_at", ""));
        if (Number.isNaN(createdAt.getTime()) || createdAt < startDate) {
          return false;
        }
      }
      if (!cleanSearch) return true;

      return [
        getString(order, "receipt_code"),
        getString(order, "buyer_name"),
        getString(order, "buyer_email"),
        getString(order, "buyer_phone"),
        ...getAssignedTickets(order),
      ].some((value) => value.toLowerCase().includes(cleanSearch));
    });
  }, [dateFilter, orders, raffleFilter, search, statusFilter]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredOrders.length / ORDERS_PER_PAGE),
  );
  const safePage = Math.min(page, totalPages);
  const visibleOrders = filteredOrders.slice(
    (safePage - 1) * ORDERS_PER_PAGE,
    safePage * ORDERS_PER_PAGE,
  );

  const getRaffleTitle = (raffleId: unknown) => {
    const raffle = raffles.find((item) => item.id === Number(raffleId));
    return raffle?.title ?? `Rifa #${String(raffleId ?? "—")}`;
  };

  const handleFilterChange = (callback: () => void) => {
    callback();
    setPage(1);
  };

  return (
    <section className="card rifto-admin-operation" aria-label="Registro de compras">
      <div className="rifto-admin__head">
        <span className="rifto-admin__icon">
          <FontAwesomeIcon icon={faListCheck} />
        </span>
        <div>
          <h2 className="rifto-admin__title">Registro de compras</h2>
          <p className="rifto-admin__subtitle">
            Filtra y revisa las órdenes, participantes y boletos vendidos.
          </p>
        </div>
      </div>

      {errorMessage && (
        <div className="alert alert--error rifto-admin__alert" role="alert">
          {errorMessage}
        </div>
      )}

      <div className="rifto-admin-orders-filters">
        <div className="rifto-admin-search__input">
          <FontAwesomeIcon icon={faMagnifyingGlass} />
          <input
            type="search"
            value={search}
            onChange={(event) =>
              handleFilterChange(() => setSearch(event.target.value))
            }
            placeholder="Buscar comprobante, comprador o boleto..."
            aria-label="Buscar compra"
          />
        </div>

        <select
          className="form-select"
          value={raffleFilter}
          onChange={(event) =>
            handleFilterChange(() => setRaffleFilter(event.target.value))
          }
          aria-label="Filtrar compras por rifa"
        >
          <option value="all">Todas las rifas</option>
          {raffles.map((raffle) => (
            <option key={raffle.id} value={raffle.id}>
              #{raffle.id} · {raffle.title}
            </option>
          ))}
        </select>

        <select
          className="form-select"
          value={statusFilter}
          onChange={(event) =>
            handleFilterChange(() =>
              setStatusFilter(event.target.value as OrderStatusFilter),
            )
          }
          aria-label="Filtrar compras por estado"
        >
          <option value="all">Todos los estados</option>
          <option value="approved">Aprobadas</option>
          <option value="rejected">Rechazadas</option>
        </select>

        <select
          className="form-select"
          value={dateFilter}
          onChange={(event) =>
            handleFilterChange(() =>
              setDateFilter(event.target.value as OrderDateFilter),
            )
          }
          aria-label="Filtrar compras por fecha"
        >
          <option value="all">Cualquier fecha</option>
          <option value="today">Hoy</option>
          <option value="7days">Últimos 7 días</option>
          <option value="30days">Últimos 30 días</option>
        </select>
      </div>

      {isLoading ? (
        <p className="rifto-admin__muted">Cargando compras...</p>
      ) : visibleOrders.length === 0 ? (
        <p className="rifto-admin__muted">
          No se encontraron compras para los filtros seleccionados.
        </p>
      ) : (
        <div className="rifto-admin-table-wrap">
          <table className="rifto-admin-table">
            <thead>
              <tr>
                <th>Comprobante</th>
                <th>Rifa</th>
                <th>Participante</th>
                <th>Boletos</th>
                <th>Fecha</th>
                <th>Total</th>
                <th>Estado</th>
                <th>Detalle</th>
              </tr>
            </thead>
            <tbody>
              {visibleOrders.map((order, index) => {
                const status = getString(order, "payment_status");
                const createdAt = getString(order, "created_at", "");

                return (
                  <tr key={getString(order, "id", String(index))}>
                    <td className="rifto-mono">
                      {getString(order, "receipt_code")}
                    </td>
                    <td>{getRaffleTitle(order.raffle_id)}</td>
                    <td>
                      <strong>{getString(order, "buyer_name")}</strong>
                      <small>{getString(order, "buyer_email")}</small>
                    </td>
                    <td>
                      {order.assigned_tickets && order.assigned_tickets.length > 0 ? (
                        <div>
                          {order.assigned_tickets.map((code, idx) => (
                            <span key={idx}>{code}</span>
                          ))}
                        </div>
                      ) : (
                        <span>{Number(order.ticket_count ?? 0)}</span>
                      )}
                    </td>
                    <td>
                      {createdAt && !Number.isNaN(new Date(createdAt).getTime())
                        ? new Date(createdAt).toLocaleDateString("es")
                        : "—"}
                    </td>
                    <td>${Number(order.total_amount ?? 0).toFixed(2)}</td>
                    <td>
                      <span
                        className={`rifto-admin-order-status rifto-admin-order-status--${status}`}
                      >
                        {status === "approved" ? "Aprobada" : "Rechazada"}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="rifto-admin-order-detail-btn"
                        onClick={() => setSelectedOrder(order)}
                      >
                        <FontAwesomeIcon icon={faReceipt} />
                        <span>Ver</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="rifto-admin-pagination">
        <span>
          Página {safePage} de {totalPages} · {filteredOrders.length} compra(s)
        </span>
        <div>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            disabled={safePage <= 1}
          >
            Anterior
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() =>
              setPage((current) => Math.min(totalPages, current + 1))
            }
            disabled={safePage >= totalPages}
          >
            Siguiente
          </button>
        </div>
      </div>

      {selectedOrder && (
        <div
          className="rifto-admin-order-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedOrder(null);
          }}
        >
          <div
            className="rifto-admin-order-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rifto-order-detail-title"
          >
            <div className="rifto-admin-order-modal__header">
              <div>
                <span>Detalle de compra</span>
                <h3 id="rifto-order-detail-title">
                  {getString(selectedOrder, "receipt_code")}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Cerrar detalle de compra"
              >
                <FontAwesomeIcon icon={faXmark} />
              </button>
            </div>

            <dl className="rifto-admin-order-details">
              <div>
                <dt>Participante</dt>
                <dd>{getString(selectedOrder, "buyer_name")}</dd>
              </div>
              <div>
                <dt>Correo</dt>
                <dd>{getString(selectedOrder, "buyer_email")}</dd>
              </div>
              <div>
                <dt>Teléfono</dt>
                <dd>{getString(selectedOrder, "buyer_phone")}</dd>
              </div>
              <div>
                <dt>Rifa</dt>
                <dd>{getRaffleTitle(selectedOrder.raffle_id)}</dd>
              </div>
              <div>
                <dt>Fecha</dt>
                <dd>
                  {new Date(
                    getString(selectedOrder, "created_at", ""),
                  ).toLocaleString("es")}
                </dd>
              </div>
              <div>
                <dt>Estado</dt>
                <dd>
                  {getString(selectedOrder, "payment_status") === "approved"
                    ? "Aprobada"
                    : "Rechazada"}
                </dd>
              </div>
            </dl>

            <div className="rifto-admin-order-modal__tickets">
              <strong>
                Boletos ({Number(selectedOrder.ticket_count ?? 0)})
              </strong>
              <div>
                {getAssignedTickets(selectedOrder).map((code) => (
                  <span key={code}>{code}</span>
                ))}
              </div>
            </div>

            <div className="rifto-admin-order-modal__total">
              <span>Total</span>
              <strong>
                ${Number(selectedOrder.total_amount ?? 0).toFixed(2)}
              </strong>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .rifto-admin-orders-filters {
          display: grid;
          grid-template-columns: minmax(240px, 1.5fr) repeat(3, minmax(150px, 1fr));
          gap: 10px;
          margin-bottom: 16px;
        }

        .rifto-admin-search__input {
          position: relative;
        }

        .rifto-admin-search__input svg {
          position: absolute;
          left: 12px;
          top: 50%;
          transform: translateY(-50%);
          color: var(--text-muted);
        }

        .rifto-admin-search__input input {
          width: 100%;
          height: 44px;
          padding: 0 12px 0 38px;
          border: 1px solid var(--border-light);
          border-radius: var(--radius-sm);
          background-color: var(--bg-surface);
        }

        .rifto-admin-table-wrap {
          overflow-x: auto;
          border: 1px solid var(--border-light);
          border-radius: var(--radius-md);
        }

        .rifto-admin-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 0.82rem;
        }

        .rifto-admin-table th,
        .rifto-admin-table td {
          padding: 10px 11px;
          border-bottom: 1px solid var(--border-light);
          text-align: left;
          vertical-align: middle;
        }

        .rifto-admin-table th {
          background-color: var(--bg-subtle);
          color: var(--text-secondary);
          font-size: 0.7rem;
          text-transform: uppercase;
          letter-spacing: 0.04em;
          white-space: nowrap;
        }

        .rifto-admin-table tbody tr:last-child td {
          border-bottom: none;
        }

        .rifto-admin-table td strong,
        .rifto-admin-table td small {
          display: block;
        }

        .rifto-admin-table td small {
          margin-top: 2px;
          color: var(--text-muted);
        }

        .rifto-admin-order-status {
          display: inline-flex;
          padding: 4px 8px;
          border-radius: var(--radius-full);
          font-size: 0.68rem;
          font-weight: 800;
          white-space: nowrap;
        }

        .rifto-admin-order-status--approved {
          background-color: var(--accent-primary-soft);
          color: var(--accent-primary-hover);
        }

        .rifto-admin-order-status--rejected {
          background-color: var(--danger-bg);
          color: var(--danger-text);
        }

        .rifto-admin-order-detail-btn {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 5px 8px;
          border: 1px solid var(--border-light);
          border-radius: var(--radius-xs);
          background-color: var(--bg-surface);
          color: var(--text-secondary);
          font-size: 0.74rem;
          font-weight: 700;
        }

        .rifto-admin-order-detail-btn:hover {
          border-color: var(--accent-primary);
          color: var(--accent-primary-hover);
        }

        .rifto-admin-pagination {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-top: 18px;
          padding-top: 14px;
          border-top: 1px solid var(--border-light);
          color: var(--text-secondary);
          font-size: 0.82rem;
        }

        .rifto-admin-pagination > div {
          display: flex;
          gap: 6px;
        }

        .rifto-admin-pagination .btn {
          height: 36px;
          font-size: 0.78rem;
        }

        .rifto-admin-order-overlay {
          position: fixed;
          inset: 0;
          z-index: 1100;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          background-color: rgba(15, 20, 25, 0.62);
        }

        .rifto-admin-order-modal {
          width: min(560px, 100%);
          padding: 22px;
          border-radius: var(--radius-lg);
          background-color: var(--bg-surface);
          box-shadow: 0 24px 70px rgba(0, 0, 0, 0.28);
        }

        .rifto-admin-order-modal__header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
          padding-bottom: 14px;
          border-bottom: 1px solid var(--border-light);
        }

        .rifto-admin-order-modal__header span {
          color: var(--text-muted);
          font-size: 0.72rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }

        .rifto-admin-order-modal__header h3 {
          margin: 3px 0 0;
          font-family: var(--font-mono);
          font-size: 1.05rem;
        }

        .rifto-admin-order-modal__header button {
          width: 34px;
          height: 34px;
          border: 1px solid var(--border-light);
          border-radius: var(--radius-sm);
          background-color: var(--bg-subtle);
          color: var(--text-secondary);
        }

        .rifto-admin-order-details {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 12px;
          margin: 18px 0;
        }

        .rifto-admin-order-details div {
          padding: 10px 12px;
          border-radius: var(--radius-sm);
          background-color: var(--bg-subtle);
        }

        .rifto-admin-order-details dt {
          color: var(--text-muted);
          font-size: 0.72rem;
        }

        .rifto-admin-order-details dd {
          margin: 3px 0 0;
          color: var(--text-primary);
          font-size: 0.86rem;
          font-weight: 600;
          overflow-wrap: anywhere;
        }

        .rifto-admin-order-modal__tickets {
          padding: 12px;
          border: 1px solid var(--border-light);
          border-radius: var(--radius-sm);
        }

        .rifto-admin-order-modal__tickets > strong {
          font-size: 0.82rem;
        }

        .rifto-admin-order-modal__tickets > div {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          margin-top: 9px;
        }

        .rifto-admin-order-modal__tickets span {
          padding: 4px 7px;
          border-radius: var(--radius-xs);
          background-color: var(--accent-primary-soft);
          color: var(--accent-primary-hover);
          font-family: var(--font-mono);
          font-size: 0.72rem;
          font-weight: 700;
        }

        .rifto-admin-order-modal__total {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-top: 16px;
          padding-top: 14px;
          border-top: 1px solid var(--border-light);
          font-size: 1rem;
        }

        .rifto-admin-order-modal__total strong {
          font-size: 1.2rem;
        }

        @media (max-width: 900px) {
          .rifto-admin-orders-filters {
            grid-template-columns: 1fr 1fr;
          }
        }

        @media (max-width: 600px) {
          .rifto-admin-orders-filters,
          .rifto-admin-order-details {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </section>
  );
}
