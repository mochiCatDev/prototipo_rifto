import { useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faChevronLeft,
  faChevronRight,
  faMagnifyingGlass,
  faTicket,
} from "@fortawesome/free-solid-svg-icons";
import { riftoApi } from "../services/api";
import type { Raffle, Ticket, TicketStatus } from "../types/rifto";

interface AdminTicketsSectionProps {
  raffles: Raffle[];
  token: string;
}

interface TicketInventoryState {
  tickets: Ticket[];
  summary: {
    total: number;
    available: number;
    assigned: number;
  };
  totalPages: number;
}

const EMPTY_INVENTORY: TicketInventoryState = {
  tickets: [],
  summary: {
    total: 0,
    available: 0,
    assigned: 0,
  },
  totalPages: 1,
};

export function AdminTicketsSection({
  raffles,
  token,
}: AdminTicketsSectionProps) {
  const [selectedRaffleId, setSelectedRaffleId] = useState("");
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<TicketStatus | "all">("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [inventory, setInventory] =
    useState<TicketInventoryState>(EMPTY_INVENTORY);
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
      .getAdminTicketInventory(Number(effectiveRaffleId), token, {
        page,
        pageSize: 50,
        status,
        search,
      })
      .then((data) => {
        if (!active) return;
        setInventory({
          tickets: data.tickets,
          summary: data.summary,
          totalPages: data.pagination.total_pages,
        });
        setErrorMessage(null);
      })
      .catch((error) => {
        if (!active) return;
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "No fue posible cargar los boletos.",
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [effectiveRaffleId, page, search, status, token]);

  const handleRaffleChange = (value: string) => {
    setSelectedRaffleId(value);
    setPage(1);
    setIsLoading(true);
  };

  const handleStatusChange = (nextStatus: TicketStatus | "all") => {
    setStatus(nextStatus);
    setPage(1);
    setIsLoading(true);
  };

  const handleSearch = (event: React.FormEvent) => {
    event.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
    setIsLoading(true);
  };

  const handlePageChange = (nextPage: number) => {
    setPage(Math.min(Math.max(nextPage, 1), inventory.totalPages));
    setIsLoading(true);
  };

  return (
    <section className="card rifto-admin-operation" aria-label="Boletos">
      <div className="rifto-admin__head">
        <span className="rifto-admin__icon">
          <FontAwesomeIcon icon={faTicket} />
        </span>
        <div>
          <h2 className="rifto-admin__title">Inventario de boletos</h2>
          <p className="rifto-admin__subtitle">
            Consulta los boletos generados y su estado por rifa.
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
              <label htmlFor="admin-tickets-raffle" className="form-label">
                Rifa
              </label>
              <select
                id="admin-tickets-raffle"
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

            <form className="rifto-admin-search" onSubmit={handleSearch}>
              <div className="rifto-admin-search__input">
                <FontAwesomeIcon icon={faMagnifyingGlass} />
                <input
                  type="search"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Buscar boleto..."
                  aria-label="Buscar boleto"
                  inputMode="numeric"
                  maxLength={5}
                />
              </div>
              <button type="submit" className="btn btn--secondary">
                Buscar
              </button>
            </form>
          </div>

          <div
            className="rifto-admin-filter-group"
            role="group"
            aria-label="Filtrar boletos por estado"
          >
            {(
              [
                ["all", "Todos"],
                ["available", "Disponibles"],
                ["assigned", "Asignados"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={`btn ${
                  status === value ? "btn--dark" : "btn--ghost"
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

          <div className="rifto-admin-ticket-summary">
            <div>
              <span>Total</span>
              <strong>{inventory.summary.total}</strong>
            </div>
            <div>
              <span>Disponibles</span>
              <strong>{inventory.summary.available}</strong>
            </div>
            <div>
              <span>Asignados</span>
              <strong>{inventory.summary.assigned}</strong>
            </div>
          </div>

          {isLoading ? (
            <p className="rifto-admin__muted">Cargando boletos...</p>
          ) : inventory.tickets.length === 0 ? (
            <p className="rifto-admin__muted">
              No se encontraron boletos para los filtros seleccionados.
            </p>
          ) : (
            <div className="rifto-admin-ticket-grid">
              {inventory.tickets.map((ticket) => (
                <div
                  key={ticket.id ?? `${ticket.raffle_id}-${ticket.ticket_code}`}
                  className={`rifto-admin-ticket rifto-admin-ticket--${ticket.status}`}
                >
                  <strong>{ticket.ticket_code}</strong>
                  <span>
                    {ticket.status === "assigned" ? "Asignado" : "Disponible"}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="rifto-admin-pagination">
            <span>
              Página {page} de {inventory.totalPages} ·{" "}
              {selectedRaffle?.title ?? "Rifa"}
            </span>
            <div>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => handlePageChange(page - 1)}
                disabled={page <= 1 || isLoading}
                aria-label="Página anterior"
              >
                <FontAwesomeIcon icon={faChevronLeft} />
              </button>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => handlePageChange(page + 1)}
                disabled={page >= inventory.totalPages || isLoading}
                aria-label="Página siguiente"
              >
                <FontAwesomeIcon icon={faChevronRight} />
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

        .rifto-admin-search {
          display: flex;
          align-items: center;
          gap: 8px;
          flex: 1 1 280px;
          max-width: 440px;
        }

        .rifto-admin-search__input {
          position: relative;
          flex: 1;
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

        .rifto-admin-ticket-summary {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 10px;
          margin-bottom: 16px;
        }

        .rifto-admin-ticket-summary > div {
          padding: 12px 14px;
          border-radius: var(--radius-sm);
          background-color: var(--bg-subtle);
        }

        .rifto-admin-ticket-summary span {
          display: block;
          color: var(--text-secondary);
          font-size: 0.76rem;
        }

        .rifto-admin-ticket-summary strong {
          font-family: var(--font-mono);
          font-size: 1.15rem;
        }

        .rifto-admin-ticket-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(94px, 1fr));
          gap: 8px;
        }

        .rifto-admin-ticket {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 2px;
          padding: 9px 6px;
          border: 1px solid var(--border-light);
          border-radius: var(--radius-sm);
        }

        .rifto-admin-ticket strong {
          font-family: var(--font-mono);
          font-size: 0.86rem;
        }

        .rifto-admin-ticket span {
          font-size: 0.66rem;
        }

        .rifto-admin-ticket--available {
          background-color: var(--ticket-available-bg);
          color: var(--ticket-available-text);
        }

        .rifto-admin-ticket--assigned {
          background-color: var(--ticket-selected-bg);
          border-color: var(--ticket-selected-border);
          color: var(--ticket-selected-text);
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
          width: 38px;
          height: 36px;
          padding: 0;
        }

        @media (max-width: 640px) {
          .rifto-admin-ticket-summary {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </section>
  );
}
