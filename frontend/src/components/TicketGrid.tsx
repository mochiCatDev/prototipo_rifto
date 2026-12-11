import { useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faShuffle,
  faEraser,
  faMagnifyingGlass,
  faCircleExclamation,
} from "@fortawesome/free-solid-svg-icons";
import type { Ticket } from "../types/rifto";

export const MAX_TICKETS_PER_ORDER = 10;

interface TicketGridProps {
  tickets: Ticket[];
  selectedCodes: string[];
  onChangeSelected: (nextCodes: string[]) => void;
  isLoading?: boolean;
}

export function TicketGrid({
  tickets,
  selectedCodes,
  onChangeSelected,
  isLoading = false,
}: TicketGridProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState<
    "all" | "available" | "assigned"
  >("all");
  const [limitNotice, setLimitNotice] = useState<string | null>(null);

  const selectedSet = useMemo(() => new Set(selectedCodes), [selectedCodes]);

  const availableTickets = useMemo(
    () => tickets.filter((t) => t.status === "available"),
    [tickets],
  );

  const filteredTickets = useMemo(() => {
    const cleanQuery = searchQuery.trim().toLowerCase();
    return tickets.filter((ticket) => {
      if (filterMode === "available" && ticket.status !== "available") {
        return false;
      }
      if (filterMode === "assigned" && ticket.status !== "assigned") {
        return false;
      }
      if (
        cleanQuery &&
        !ticket.ticket_code.toLowerCase().includes(cleanQuery)
      ) {
        return false;
      }
      return true;
    });
  }, [tickets, searchQuery, filterMode]);

  const handleToggleTicket = (ticket: Ticket) => {
    if (ticket.status === "assigned") return;
    setLimitNotice(null);

    const code = ticket.ticket_code;
    if (selectedSet.has(code)) {
      onChangeSelected(selectedCodes.filter((item) => item !== code));
      return;
    }

    if (selectedCodes.length >= MAX_TICKETS_PER_ORDER) {
      setLimitNotice(
        `Solo puedes seleccionar hasta ${MAX_TICKETS_PER_ORDER} boletos por orden.`,
      );
      return;
    }

    onChangeSelected([...selectedCodes, code]);
  };

  // Agrega boletos aleatorios disponibles conservando siempre los ya seleccionados
  const handleRandomSelect = (countToAdd: number) => {
    setLimitNotice(null);

    if (selectedCodes.length >= MAX_TICKETS_PER_ORDER) {
      setLimitNotice(
        `Ya alcanzaste el límite de ${MAX_TICKETS_PER_ORDER} boletos por orden.`,
      );
      return;
    }

    const remainingSlots = MAX_TICKETS_PER_ORDER - selectedCodes.length;
    const candidates = availableTickets
      .map((t) => t.ticket_code)
      .filter((code) => !selectedSet.has(code));

    if (!candidates.length) {
      setLimitNotice("No hay más boletos disponibles para agregar.");
      return;
    }

    const shuffled = [...candidates];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    const actualToAdd = Math.min(countToAdd, remainingSlots, shuffled.length);
    const picked = shuffled.slice(0, actualToAdd);

    if (actualToAdd < countToAdd) {
      setLimitNotice(
        `Se agregaron ${actualToAdd} boleto(s) respetando el máximo de ${MAX_TICKETS_PER_ORDER} por orden y tu selección previa.`,
      );
    }

    onChangeSelected([...selectedCodes, ...picked]);
  };

  const handleClearSelection = () => {
    setLimitNotice(null);
    onChangeSelected([]);
  };

  return (
    <section
      id="grilla-boletos"
      className="section-block"
      aria-label="Grilla de boletos"
    >
      <div className="card">
        <div className="rifto-grid-top">
          <div>
            <h2 className="rifto-grid-title">Selección de boletos</h2>
            <p className="rifto-grid-subtitle">
              Elige tus números en la grilla o usa selección aleatoria (máximo{" "}
              {MAX_TICKETS_PER_ORDER} boletos por orden).
            </p>
          </div>

          <div className="rifto-selection-badge">
            <span>Seleccionados:</span>
            <strong>
              {selectedCodes.length} / {MAX_TICKETS_PER_ORDER}
            </strong>
          </div>
        </div>

        <div className="ticket-legend">
          <div className="ticket-legend__items">
            <span className="ticket-legend__item">
              <span className="ticket-swatch ticket-swatch--available" />
              <span>Disponible</span>
            </span>
            <span className="ticket-legend__item">
              <span className="ticket-swatch ticket-swatch--assigned" />
              <span>Asignado</span>
            </span>
            <span className="ticket-legend__item">
              <span className="ticket-swatch ticket-swatch--selected" />
              <span>Seleccionado</span>
            </span>
          </div>
        </div>

        <div className="rifto-grid-controls">
          <div className="rifto-search-box">
            <FontAwesomeIcon
              icon={faMagnifyingGlass}
              className="rifto-search-box__icon"
            />
            <input
              type="text"
              className="form-input rifto-search-box__input"
              placeholder="Buscar número de 5 dígitos..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Buscar número de boleto"
            />
          </div>

          <div
            className="rifto-filter-group"
            role="group"
            aria-label="Filtrar boletos"
          >
            <button
              type="button"
              className={`btn ${filterMode === "all" ? "btn--dark" : "btn--ghost"}`}
              onClick={() => setFilterMode("all")}
            >
              Todos
            </button>
            <button
              type="button"
              className={`btn ${filterMode === "available" ? "btn--dark" : "btn--ghost"}`}
              onClick={() => setFilterMode("available")}
            >
              Disponibles
            </button>
            <button
              type="button"
              className={`btn ${filterMode === "assigned" ? "btn--dark" : "btn--ghost"}`}
              onClick={() => setFilterMode("assigned")}
            >
              Asignados
            </button>
          </div>

          <div className="rifto-random-group">
            {[1, 3, 5].map((n) => (
              <button
                key={n}
                type="button"
                className="btn btn--secondary"
                disabled={
                  isLoading || selectedCodes.length >= MAX_TICKETS_PER_ORDER
                }
                onClick={() => handleRandomSelect(n)}
                title={`Agregar ${n} boleto(s) al azar conservando seleccionados`}
              >
                <FontAwesomeIcon icon={faShuffle} />
                <span>+{n} al azar</span>
              </button>
            ))}

            <button
              type="button"
              className="btn btn--ghost"
              disabled={!selectedCodes.length}
              onClick={handleClearSelection}
            >
              <FontAwesomeIcon icon={faEraser} />
              <span>Limpiar</span>
            </button>
          </div>
        </div>

        {limitNotice && (
          <div className="alert alert--error rifto-grid-notice" role="status">
            <FontAwesomeIcon icon={faCircleExclamation} />
            <span>{limitNotice}</span>
          </div>
        )}

        {isLoading ? (
          <div className="rifto-grid-empty">Cargando boletos del sorteo...</div>
        ) : filteredTickets.length === 0 ? (
          <div className="rifto-grid-empty">
            No se encontraron boletos con ese criterio de búsqueda.
          </div>
        ) : (
          <div className="ticket-grid">
            {filteredTickets.map((ticket) => {
              const isSelected = selectedSet.has(ticket.ticket_code);
              const isAssigned = ticket.status === "assigned";

              const stateClass = isAssigned
                ? "ticket-btn--assigned"
                : isSelected
                  ? "ticket-btn--selected"
                  : "ticket-btn--available";

              return (
                <button
                  key={`${ticket.raffle_id}-${ticket.ticket_code}`}
                  type="button"
                  disabled={isAssigned}
                  aria-pressed={isSelected}
                  onClick={() => handleToggleTicket(ticket)}
                  className={`ticket-btn ${stateClass}`}
                >
                  {ticket.ticket_code}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <style>{`
        .rifto-grid-top {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 16px;
          flex-wrap: wrap;
          margin-bottom: 14px;
        }

        .rifto-grid-title {
          margin: 0;
          font-size: 1.35rem;
          font-weight: 800;
        }

        .rifto-grid-subtitle {
          margin: 4px 0 0;
          font-size: 0.9rem;
          color: var(--text-secondary);
        }

        .rifto-selection-badge {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 8px 14px;
          border-radius: var(--radius-full);
          background-color: var(--accent-primary-soft);
          color: var(--accent-primary-hover);
          font-size: 0.9rem;
        }

        .rifto-selection-badge strong {
          font-family: var(--font-mono);
          font-size: 1rem;
        }

        .rifto-grid-controls {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 18px;
          padding-bottom: 16px;
          border-bottom: 1px solid var(--border-light);
        }

        .rifto-search-box {
          position: relative;
          flex: 1 1 220px;
          min-width: 200px;
        }

        .rifto-search-box__icon {
          position: absolute;
          left: 13px;
          top: 50%;
          transform: translateY(-50%);
          color: var(--text-muted);
          font-size: 0.9rem;
        }

        .rifto-search-box__input {
          width: 100%;
          padding-left: 38px;
        }

        .rifto-filter-group,
        .rifto-random-group {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }

        .rifto-filter-group .btn,
        .rifto-random-group .btn {
          height: 38px;
          padding: 0 12px;
          font-size: 0.85rem;
        }

        .rifto-grid-notice {
          margin-bottom: 16px;
        }

        .rifto-grid-empty {
          padding: 36px 16px;
          text-align: center;
          color: var(--text-secondary);
          background-color: var(--bg-subtle);
          border-radius: var(--radius-md);
          font-size: 0.95rem;
        }
      `}</style>
    </section>
  );
}
