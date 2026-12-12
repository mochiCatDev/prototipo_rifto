import { useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faShuffle,
  faEraser,
  faTicket,
  faXmark,
  faMagnifyingGlass,
  faChevronLeft,
  faChevronRight,
  faAnglesLeft,
  faAnglesRight,
} from "@fortawesome/free-solid-svg-icons";
import type { Ticket } from "../types/rifto";

export const MAX_TICKETS_PER_ORDER = 10;
const TICKETS_PER_PAGE = 100;

interface TicketGridProps {
  tickets: Ticket[];
  selectedCodes: string[];
  onChangeSelected: (nextCodes: string[]) => void;
  onNotify: (message: string) => void;
  isLoading?: boolean;
}

interface PaginationBarProps {
  page: number;
  totalPages: number;
  totalItems: number;
  firstCode: string;
  lastCode: string;
  disabled?: boolean;
  onPageChange: (page: number) => void;
}

function pickRandomCodes(candidates: string[], count: number): string[] {
  const shuffled = [...candidates];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, count);
}

function buildPageWindow(page: number, totalPages: number): number[] {
  const windowSize = 5;
  const end = Math.min(
    totalPages,
    Math.max(1, page - Math.floor(windowSize / 2)) + windowSize - 1,
  );
  const start = Math.max(1, end - windowSize + 1);

  const pages: number[] = [];
  for (let current = start; current <= end; current += 1) {
    pages.push(current);
  }
  return pages;
}

function PaginationBar({
  page,
  totalPages,
  totalItems,
  firstCode,
  lastCode,
  disabled = false,
  onPageChange,
}: PaginationBarProps) {
  const pages = buildPageWindow(page, totalPages);
  const firstPageInWindow = pages[0] ?? 1;
  const lastPageInWindow = pages[pages.length - 1] ?? totalPages;

  return (
    <div className="rifto-pagination" aria-label="Paginación de boletos">
      <div className="rifto-pagination__summary">
        <span>
          Mostrando <strong>{firstCode}</strong>–<strong>{lastCode}</strong> de{" "}
          <strong>{totalItems}</strong> boletos
        </span>
        <span className="rifto-pagination__page">
          Página {page} de {totalPages}
        </span>
      </div>

      <div className="rifto-pagination__controls">
        <button
          type="button"
          className="rifto-pagination__btn"
          onClick={() => onPageChange(1)}
          disabled={disabled || page <= 1}
          aria-label="Primera página"
          title="Primera página"
        >
          <FontAwesomeIcon icon={faAnglesLeft} />
        </button>
        <button
          type="button"
          className="rifto-pagination__btn"
          onClick={() => onPageChange(page - 1)}
          disabled={disabled || page <= 1}
          aria-label="Página anterior"
          title="Página anterior"
        >
          <FontAwesomeIcon icon={faChevronLeft} />
        </button>

        {firstPageInWindow > 1 && (
          <>
            <button
              type="button"
              className="rifto-pagination__btn"
              onClick={() => onPageChange(1)}
              disabled={disabled}
            >
              1
            </button>
            {firstPageInWindow > 2 && (
              <span className="rifto-pagination__ellipsis">…</span>
            )}
          </>
        )}

        {pages.map((pageNumber) => (
          <button
            key={pageNumber}
            type="button"
            className={`rifto-pagination__btn ${
              pageNumber === page ? "rifto-pagination__btn--active" : ""
            }`}
            onClick={() => onPageChange(pageNumber)}
            disabled={disabled}
            aria-current={pageNumber === page ? "page" : undefined}
          >
            {pageNumber}
          </button>
        ))}

        {lastPageInWindow < totalPages && (
          <>
            {lastPageInWindow < totalPages - 1 && (
              <span className="rifto-pagination__ellipsis">…</span>
            )}
            <button
              type="button"
              className="rifto-pagination__btn"
              onClick={() => onPageChange(totalPages)}
              disabled={disabled}
            >
              {totalPages}
            </button>
          </>
        )}

        <button
          type="button"
          className="rifto-pagination__btn"
          onClick={() => onPageChange(page + 1)}
          disabled={disabled || page >= totalPages}
          aria-label="Página siguiente"
          title="Página siguiente"
        >
          <FontAwesomeIcon icon={faChevronRight} />
        </button>
        <button
          type="button"
          className="rifto-pagination__btn"
          onClick={() => onPageChange(totalPages)}
          disabled={disabled || page >= totalPages}
          aria-label="Última página"
          title="Última página"
        >
          <FontAwesomeIcon icon={faAnglesRight} />
        </button>
      </div>
    </div>
  );
}

export function TicketGrid({
  tickets,
  selectedCodes,
  onChangeSelected,
  onNotify,
  isLoading = false,
}: TicketGridProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [filterMode, setFilterMode] = useState<
    "all" | "available" | "assigned"
  >("all");
  const [currentPage, setCurrentPage] = useState(1);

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

  const totalPages = Math.max(
    1,
    Math.ceil(filteredTickets.length / TICKETS_PER_PAGE),
  );
  const safePage = Math.min(Math.max(currentPage, 1), totalPages);
  const pageStartIndex = (safePage - 1) * TICKETS_PER_PAGE;
  const pageTickets = filteredTickets.slice(
    pageStartIndex,
    pageStartIndex + TICKETS_PER_PAGE,
  );
  const firstCode = pageTickets[0]?.ticket_code ?? "—";
  const lastCode = pageTickets[pageTickets.length - 1]?.ticket_code ?? "—";
  const showPagination = !isLoading && totalPages > 1;

  const handlePageChange = (nextPage: number) => {
    const targetPage = Math.min(Math.max(nextPage, 1), totalPages);
    setCurrentPage(targetPage);
    window.requestAnimationFrame(() => {
      document
        .getElementById("ticket-grid-page")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setCurrentPage(1);
  };

  const handleFilterChange = (nextFilter: "all" | "available" | "assigned") => {
    setFilterMode(nextFilter);
    setCurrentPage(1);
  };

  const handleToggleTicket = (ticket: Ticket) => {
    if (ticket.status === "assigned") return;

    const code = ticket.ticket_code;
    if (selectedSet.has(code)) {
      onChangeSelected(selectedCodes.filter((item) => item !== code));
      return;
    }

    if (selectedCodes.length >= MAX_TICKETS_PER_ORDER) {
      onNotify(
        `Solo puedes seleccionar hasta ${MAX_TICKETS_PER_ORDER} boletos por orden.`,
      );
      return;
    }

    onChangeSelected([...selectedCodes, code]);
  };

  // Agrega boletos aleatorios disponibles conservando siempre los ya seleccionados
  const handleRandomSelect = (countToAdd: number) => {
    if (selectedCodes.length >= MAX_TICKETS_PER_ORDER) {
      onNotify(
        `Ya alcanzaste el límite de ${MAX_TICKETS_PER_ORDER} boletos por orden.`,
      );
      return;
    }

    const remainingSlots = MAX_TICKETS_PER_ORDER - selectedCodes.length;
    const candidates = availableTickets
      .map((t) => t.ticket_code)
      .filter((code) => !selectedSet.has(code));

    if (!candidates.length) {
      onNotify("No hay más boletos disponibles para agregar.");
      return;
    }

    const actualToAdd = Math.min(countToAdd, remainingSlots, candidates.length);
    const picked = pickRandomCodes(candidates, actualToAdd);

    if (actualToAdd < countToAdd) {
      onNotify(
        `Se agregaron ${actualToAdd} boleto(s) respetando el máximo de ${MAX_TICKETS_PER_ORDER} por orden y tu selección previa.`,
      );
    }

    onChangeSelected([...selectedCodes, ...picked]);
  };

  const handleClearSelection = () => {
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
              onChange={(e) => handleSearchChange(e.target.value)}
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
              onClick={() => handleFilterChange("all")}
            >
              Todos
            </button>
            <button
              type="button"
              className={`btn ${filterMode === "available" ? "btn--dark" : "btn--ghost"}`}
              onClick={() => handleFilterChange("available")}
            >
              Disponibles
            </button>
            <button
              type="button"
              className={`btn ${filterMode === "assigned" ? "btn--dark" : "btn--ghost"}`}
              onClick={() => handleFilterChange("assigned")}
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
                disabled={isLoading}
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

        <div
          className={`rifto-selected-tickets-shell ${
            selectedCodes.length > 0
              ? "rifto-selected-tickets-shell--open"
              : ""
          }`}
          aria-hidden={selectedCodes.length === 0}
        >
          <div
            className="rifto-selected-tickets"
            role="region"
            aria-label="Boletos seleccionados"
          >
            <div className="rifto-selected-tickets__header">
              <div>
                <h3 className="rifto-selected-tickets__title">
                  Boletos seleccionados
                </h3>
                <p className="rifto-selected-tickets__subtitle">
                  Elimina de esta lista los boletos que no quieras comprar.
                </p>
              </div>
              <span
                className="rifto-selected-tickets__count"
                aria-label={`${selectedCodes.length} de ${MAX_TICKETS_PER_ORDER} boletos seleccionados`}
              >
                {selectedCodes.length} / {MAX_TICKETS_PER_ORDER}
              </span>
            </div>

            <div className="rifto-selected-tickets__list">
              {selectedCodes.map((code) => (
                <div key={code} className="rifto-selected-tickets__item">
                  <span className="rifto-selected-tickets__icon">
                    <FontAwesomeIcon icon={faTicket} />
                  </span>
                  <span className="rifto-selected-tickets__code">{code}</span>
                  <button
                    type="button"
                    className="rifto-selected-tickets__remove"
                    onClick={() =>
                      onChangeSelected(
                        selectedCodes.filter((selectedCode) => selectedCode !== code),
                      )
                    }
                    aria-label={`Eliminar boleto ${code}`}
                    title={`Eliminar boleto ${code}`}
                  >
                    <FontAwesomeIcon icon={faXmark} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {showPagination && (
          <PaginationBar
            page={safePage}
            totalPages={totalPages}
            totalItems={filteredTickets.length}
            firstCode={firstCode}
            lastCode={lastCode}
            disabled={isLoading}
            onPageChange={handlePageChange}
          />
        )}

        {isLoading ? (
          <div className="rifto-grid-empty">Cargando boletos del sorteo...</div>
        ) : filteredTickets.length === 0 ? (
          <div className="rifto-grid-empty">
            No se encontraron boletos con ese criterio de búsqueda.
          </div>
        ) : (
          <>
            <div id="ticket-grid-page" className="ticket-grid">
              {pageTickets.map((ticket) => {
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

            {showPagination && (
              <PaginationBar
                page={safePage}
                totalPages={totalPages}
                totalItems={filteredTickets.length}
                firstCode={firstCode}
                lastCode={lastCode}
                disabled={isLoading}
                onPageChange={handlePageChange}
              />
            )}
          </>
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

        .rifto-selected-tickets-shell {
          display: grid;
          grid-template-rows: 0fr;
          opacity: 0;
          visibility: hidden;
          transform: translateY(-8px);
          margin-bottom: 0;
          transition:
            grid-template-rows 0.3s ease,
            opacity 0.25s ease,
            transform 0.3s ease,
            margin-bottom 0.3s ease,
            visibility 0s linear 0.3s;
        }

        .rifto-selected-tickets-shell--open {
          grid-template-rows: 1fr;
          opacity: 1;
          visibility: visible;
          transform: translateY(0);
          margin-bottom: 16px;
          transition:
            grid-template-rows 0.3s ease,
            opacity 0.25s ease,
            transform 0.3s ease,
            margin-bottom 0.3s ease,
            visibility 0s linear 0s;
        }

        .rifto-selected-tickets {
          min-height: 0;
          overflow: hidden;
          padding: 14px 16px;
          border: 1px solid #a7f3d0;
          border-radius: var(--radius-md);
          background-color: var(--accent-primary-soft);
        }

        .rifto-selected-tickets__header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 12px;
        }

        .rifto-selected-tickets__title {
          margin: 0;
          font-size: 0.95rem;
          font-weight: 800;
          color: var(--text-primary);
        }

        .rifto-selected-tickets__subtitle {
          margin: 2px 0 0;
          font-size: 0.82rem;
          color: var(--text-secondary);
        }

        .rifto-selected-tickets__count {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 30px;
          height: 30px;
          padding: 0 9px;
          border-radius: var(--radius-full);
          background-color: var(--ticket-selected-bg);
          color: var(--ticket-selected-text);
          font-family: var(--font-mono);
          font-size: 0.84rem;
          font-weight: 800;
          flex-shrink: 0;
        }

        .rifto-selected-tickets__list {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }

        .rifto-selected-tickets__item {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          min-height: 38px;
          padding: 5px 7px 5px 10px;
          border: 1px solid var(--ticket-selected-border);
          border-radius: var(--radius-sm);
          background-color: var(--bg-surface);
        }

        .rifto-selected-tickets__icon {
          display: inline-flex;
          align-items: center;
          color: var(--accent-primary-hover);
          font-size: 0.8rem;
        }

        .rifto-selected-tickets__code {
          font-family: var(--font-mono);
          font-size: 0.9rem;
          font-weight: 800;
          color: var(--text-primary);
        }

        .rifto-selected-tickets__remove {
          width: 26px;
          height: 26px;
          padding: 0;
          border: none;
          border-radius: var(--radius-xs);
          background-color: transparent;
          color: var(--text-muted);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          transition: background-color 0.15s ease, color 0.15s ease;
        }

        .rifto-selected-tickets__remove:hover,
        .rifto-selected-tickets__remove:focus-visible {
          background-color: var(--danger-bg);
          color: var(--danger-text);
          outline: none;
        }

        .rifto-pagination {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 12px 14px;
          margin: 0 0 16px;
          border: 1px solid var(--border-light);
          border-radius: var(--radius-md);
          background-color: var(--bg-subtle);
        }

        .rifto-pagination__summary {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 10px;
          font-size: 0.86rem;
          color: var(--text-secondary);
        }

        .rifto-pagination__summary strong {
          color: var(--text-primary);
          font-family: var(--font-mono);
        }

        .rifto-pagination__page {
          padding-left: 10px;
          border-left: 1px solid var(--border-light);
          font-size: 0.8rem;
          color: var(--text-muted);
        }

        .rifto-pagination__controls {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 6px;
        }

        .rifto-pagination__btn {
          min-width: 34px;
          height: 34px;
          padding: 0 10px;
          border-radius: var(--radius-sm);
          border: 1px solid var(--border-light);
          background-color: var(--bg-surface);
          color: var(--text-primary);
          font-size: 0.84rem;
          font-weight: 600;
          cursor: pointer;
          transition: border-color 0.15s ease, color 0.15s ease,
            background-color 0.15s ease;
        }

        .rifto-pagination__btn:hover:not(:disabled) {
          border-color: var(--accent-primary);
          color: var(--accent-primary-hover);
        }

        .rifto-pagination__btn--active {
          background-color: var(--accent-primary);
          border-color: var(--accent-primary);
          color: #ffffff;
        }

        .rifto-pagination__btn--active:hover:not(:disabled) {
          color: #ffffff;
        }

        .rifto-pagination__btn:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }

        .rifto-pagination__ellipsis {
          padding: 0 2px;
          color: var(--text-muted);
          font-size: 0.84rem;
        }

        .ticket-grid + .rifto-pagination {
          margin-top: 16px;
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
