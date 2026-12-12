import { useEffect, useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faMagnifyingGlass,
  faUsers,
} from "@fortawesome/free-solid-svg-icons";
import { riftoApi } from "../services/api";
import type { AdminParticipant, Raffle } from "../types/rifto";

interface AdminParticipantsSectionProps {
  raffles: Raffle[];
  token: string;
}

const PARTICIPANTS_PER_PAGE = 12;

export function AdminParticipantsSection({
  raffles,
  token,
}: AdminParticipantsSectionProps) {
  const [selectedRaffleId, setSelectedRaffleId] = useState("");
  const [participants, setParticipants] = useState<AdminParticipant[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "approved" | "rejected">(
    "all",
  );
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const defaultRaffleId =
    raffles.find((raffle) => raffle.status === "active")?.id ?? raffles[0]?.id;
  const effectiveRaffleId = selectedRaffleId || String(defaultRaffleId ?? "");
  const selectedRaffle = raffles.find(
    (raffle) => raffle.id === Number(effectiveRaffleId),
  );

  useEffect(() => {
    if (!effectiveRaffleId || !token) return;

    let active = true;
    void riftoApi
      .getAdminParticipants(Number(effectiveRaffleId), token)
      .then((data) => {
        if (!active) return;
        setParticipants(data);
        setErrorMessage(null);
      })
      .catch((error) => {
        if (!active) return;
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "No fue posible cargar los participantes.",
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [effectiveRaffleId, token]);

  const filteredParticipants = useMemo(() => {
    const cleanSearch = search.trim().toLowerCase();

    return participants.filter((participant) => {
      if (
        statusFilter !== "all" &&
        participant.payment_status !== statusFilter
      ) {
        return false;
      }
      if (!cleanSearch) return true;

      return [
        participant.buyer_name,
        participant.buyer_email,
        participant.buyer_phone ?? "",
        participant.receipt_code,
        ...participant.assigned_tickets,
      ].some((value) => value.toLowerCase().includes(cleanSearch));
    });
  }, [participants, search, statusFilter]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredParticipants.length / PARTICIPANTS_PER_PAGE),
  );
  const safePage = Math.min(page, totalPages);
  const visibleParticipants = filteredParticipants.slice(
    (safePage - 1) * PARTICIPANTS_PER_PAGE,
    safePage * PARTICIPANTS_PER_PAGE,
  );

  const handleRaffleChange = (value: string) => {
    setSelectedRaffleId(value);
    setPage(1);
    setIsLoading(true);
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  const handleStatusChange = (
    value: "all" | "approved" | "rejected",
  ) => {
    setStatusFilter(value);
    setPage(1);
  };

  return (
    <section
      className="card rifto-admin-operation"
      aria-label="Participantes"
    >
      <div className="rifto-admin__head">
        <span className="rifto-admin__icon">
          <FontAwesomeIcon icon={faUsers} />
        </span>
        <div>
          <h2 className="rifto-admin__title">Participantes</h2>
          <p className="rifto-admin__subtitle">
            Revisa las personas que compraron boletos y sus datos de contacto.
          </p>
        </div>
      </div>

      {raffles.length === 0 ? (
        <p className="rifto-admin__muted">
          Todavía no hay rifas para consultar.
        </p>
      ) : (
        <>
          <div className="rifto-admin-operation__toolbar">
            <div className="form-field">
              <label htmlFor="admin-participants-raffle" className="form-label">
                Rifa
              </label>
              <select
                id="admin-participants-raffle"
                className="form-select"
                value={effectiveRaffleId}
                onChange={(event) => handleRaffleChange(event.target.value)}
              >
                {raffles.map((raffle) => (
                  <option key={raffle.id} value={raffle.id}>
                    #{raffle.id} · {raffle.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="rifto-admin-search__input">
              <FontAwesomeIcon icon={faMagnifyingGlass} />
              <input
                type="search"
                value={search}
                onChange={(event) => handleSearchChange(event.target.value)}
                placeholder="Buscar participante, correo o comprobante..."
                aria-label="Buscar participante"
              />
            </div>
          </div>

          <div
            className="rifto-admin-filter-group"
            role="group"
            aria-label="Filtrar participantes por estado"
          >
            {(
              [
                ["all", "Todos"],
                ["approved", "Aprobados"],
                ["rejected", "Rechazados"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={`btn ${
                  statusFilter === value ? "btn--dark" : "btn--ghost"
                }`}
                onClick={() => handleStatusChange(value)}
              >
                {label}
              </button>
            ))}
          </div>

          {errorMessage && (
            <div className="alert alert--error rifto-admin__alert" role="alert">
              {errorMessage}
            </div>
          )}

          {isLoading ? (
            <p className="rifto-admin__muted">Cargando participantes...</p>
          ) : visibleParticipants.length === 0 ? (
            <p className="rifto-admin__muted">
              No se encontraron participantes para los filtros seleccionados.
            </p>
          ) : (
            <div className="rifto-admin-table-wrap">
              <table className="rifto-admin-table">
                <thead>
                  <tr>
                    <th>Participante</th>
                    <th>Contacto</th>
                    <th>Boletos</th>
                    <th>Comprobante</th>
                    <th>Total</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleParticipants.map((participant) => (
                    <tr key={participant.order_id}>
                      <td>
                        <strong>{participant.buyer_name}</strong>
                      </td>
                      <td>
                        <span>{participant.buyer_email}</span>
                        {participant.buyer_phone && (
                          <small>{participant.buyer_phone}</small>
                        )}
                      </td>
                      <td>
                        <div className="rifto-admin-ticket-chips">
                          {participant.assigned_tickets.map((code) => (
                            <span key={code}>{code}</span>
                          ))}
                        </div>
                      </td>
                      <td className="rifto-mono">
                        {participant.receipt_code}
                      </td>
                      <td>${participant.total_amount.toFixed(2)}</td>
                      <td>
                        <span
                          className={`rifto-admin-order-status rifto-admin-order-status--${participant.payment_status}`}
                        >
                          {participant.payment_status === "approved"
                            ? "Aprobado"
                            : "Rechazado"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="rifto-admin-pagination">
            <span>
              Página {safePage} de {totalPages} · {filteredParticipants.length}{" "}
              participante(s) · {selectedRaffle?.title ?? "Rifa"}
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
        </>
      )}

      <style>{`
        .rifto-admin-operation__toolbar {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 14px;
          flex-wrap: wrap;
          margin-bottom: 16px;
        }

        .rifto-admin-operation__toolbar .form-field {
          min-width: 240px;
          flex: 1 1 280px;
        }

        .rifto-admin-search__input {
          position: relative;
          flex: 1 1 280px;
          max-width: 440px;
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

        .rifto-admin-filter-group {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin-bottom: 16px;
        }

        .rifto-admin-filter-group .btn {
          height: 38px;
          font-size: 0.82rem;
        }

        .rifto-admin-table-wrap {
          overflow-x: auto;
          border: 1px solid var(--border-light);
          border-radius: var(--radius-md);
        }

        .rifto-admin-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 0.84rem;
        }

        .rifto-admin-table th,
        .rifto-admin-table td {
          padding: 11px 12px;
          border-bottom: 1px solid var(--border-light);
          text-align: left;
          vertical-align: top;
        }

        .rifto-admin-table th {
          background-color: var(--bg-subtle);
          color: var(--text-secondary);
          font-size: 0.74rem;
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }

        .rifto-admin-table tbody tr:last-child td {
          border-bottom: none;
        }

        .rifto-admin-table td span,
        .rifto-admin-table td small {
          display: block;
        }

        .rifto-admin-table td small {
          margin-top: 2px;
          color: var(--text-muted);
        }

        .rifto-admin-ticket-chips {
          display: flex;
          flex-wrap: wrap;
          gap: 4px;
          max-width: 190px;
        }

        .rifto-admin-ticket-chips span {
          display: inline-flex;
          padding: 2px 6px;
          border-radius: var(--radius-xs);
          background-color: var(--accent-primary-soft);
          color: var(--accent-primary-hover);
          font-family: var(--font-mono);
          font-size: 0.68rem;
          font-weight: 700;
        }

        .rifto-admin-order-status {
          display: inline-flex;
          padding: 4px 8px;
          border-radius: var(--radius-full);
          font-size: 0.7rem;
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
      `}</style>
    </section>
  );
}
