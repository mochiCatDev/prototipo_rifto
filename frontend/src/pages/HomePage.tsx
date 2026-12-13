import { useCallback, useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCircleExclamation,
  faRotateRight,
  faTicket,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { ApiError, riftoApi } from "../services/api";
import type { Raffle, Ticket } from "../types/rifto";
import { RaffleBanner } from "../components/RaffleBanner";
import { ProgressBar } from "../components/ProgressBar";
import { PrizesSection } from "../components/PrizesSection";
import { TicketGrid } from "../components/TicketGrid";
import { OrderCheckout } from "../components/OrderCheckout";
import { useToast } from "../components/Toast";
import "../components/Toast.css";

export function HomePage() {
  const [raffle, setRaffle] = useState<Raffle | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [isLoadingRaffle, setIsLoadingRaffle] = useState(true);
  const [isLoadingTickets, setIsLoadingTickets] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPurchaseOpen, setIsPurchaseOpen] = useState(false);
  const { toast, toasts, dismiss } = useToast();

  const loadRaffleAndTickets = useCallback(async () => {
    setErrorMessage(null);
    setIsLoadingRaffle(true);

    try {
      const activeRaffle = await riftoApi.getActiveRaffle();
      setRaffle(activeRaffle);

      setIsLoadingTickets(true);
      const raffleTickets = await riftoApi.getRaffleTickets(activeRaffle.id);
      setTickets(raffleTickets);

      const assignedSet = new Set(
        raffleTickets
          .filter((t) => t.status === "assigned")
          .map((t) => t.ticket_code),
      );
      setSelectedCodes((prev) => prev.filter((code) => !assignedSet.has(code)));
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("No se pudo cargar la información del sorteo activo.");
      }
    } finally {
      setIsLoadingRaffle(false);
      setIsLoadingTickets(false);
    }
  }, []);

  useEffect(() => {
    void loadRaffleAndTickets();
  }, [loadRaffleAndTickets]);

  useEffect(() => {
    if (!isPurchaseOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closePurchaseModal();
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isPurchaseOpen]);

  // Listen for toast event from Navbar
  useEffect(() => {
    const handleShowToast = () => {
      toast({
        message: "Por favor seleccione al menos un boleto antes de comprar.",
        variant: "error",
      });
    };
    window.addEventListener("show-toast", handleShowToast);
    return () => window.removeEventListener("show-toast", handleShowToast);
  }, [toast]);

  const handleJumpToGrid = () => {
    const el = document.getElementById("grilla-boletos");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const openPurchaseModal = () => {
    if (selectedCodes.length === 0) {
      toast({
        message: "Por favor seleccione al menos un boleto antes de comprar.",
        variant: "error",
      });
      return;
    }
    setIsPurchaseOpen(true);
  };
  const closePurchaseModal = () => setIsPurchaseOpen(false);

  const handleRemoveSelectedCode = (codeToRemove: string) => {
    setSelectedCodes((prev) => prev.filter((code) => code !== codeToRemove));
  };

  const handleOrderCompleted = async () => {
    await loadRaffleAndTickets();
  };

  const totalTickets =
    raffle?.total_tickets && raffle.total_tickets > 0
      ? raffle.total_tickets
      : tickets.length;

  const assignedCountFromTickets = tickets.filter(
    (t) => t.status === "assigned",
  ).length;
  const assignedTickets =
    tickets.length > 0
      ? assignedCountFromTickets
      : (raffle?.assigned_tickets ?? 0);

  const availableTickets = Math.max(0, totalTickets - assignedTickets);

  if (isLoadingRaffle && !raffle) {
    return (
      <div className="container section-block">
        <div className="card rifto-state-card">Cargando sorteo activo...</div>
      </div>
    );
  }

  if (errorMessage && !raffle) {
    return (
      <div className="container section-block">
        <div className="card rifto-state-card">
          <div className="alert alert--error">
            <FontAwesomeIcon icon={faCircleExclamation} />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            className="btn btn--primary rifto-retry-btn"
            onClick={() => void loadRaffleAndTickets()}
          >
            <FontAwesomeIcon icon={faRotateRight} />
            <span>Reintentar</span>
          </button>
        </div>

        <style>{`
          .rifto-state-card {
            text-align: center;
            padding: 40px 24px;
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 16px;
          }
        `}</style>
      </div>
    );
  }

  if (!raffle) {
    return null;
  }

  return (
    <div className="container">
      <div className="rifto-toast-container">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`rifto-toast rifto-toast-${toast.variant}`}
          >
            <span>{toast.message}</span>
            <button
              type="button"
              className="rifto-toast-close"
              onClick={() => dismiss(toast.id)}
            >
              <FontAwesomeIcon icon={faXmark} />
            </button>
          </div>
        ))}
      </div>

      {errorMessage && (
        <div className="section-block">
          <div className="alert alert--error" role="alert">
            <FontAwesomeIcon icon={faCircleExclamation} />
            <span>{errorMessage}</span>
          </div>
        </div>
      )}

      <RaffleBanner
        raffle={raffle}
        onJumpToGrid={handleJumpToGrid}
        onBuyNow={openPurchaseModal}
      />

      <ProgressBar
        totalTickets={totalTickets}
        assignedTickets={assignedTickets}
        availableTickets={availableTickets}
      />

      <PrizesSection prizes={raffle.prizes ?? []} />

      <TicketGrid
        tickets={tickets}
        selectedCodes={selectedCodes}
        onChangeSelected={setSelectedCodes}
        onNotify={(message) => toast({ message, variant: "error" })}
        isLoading={isLoadingTickets}
      />

      <section className="section-block rifto-buy-cta" aria-label="Comprar boletos">
        <div className="card rifto-buy-cta__card">
          <div>
            <p className="rifto-buy-cta__eyebrow">¿Listo para participar?</p>
            <h2 className="rifto-buy-cta__title">Compra tus boletos en segundos</h2>
            <p className="rifto-buy-cta__subtitle">
              Selecciona tus números en la grilla y completa tu compra en una ventana segura.
              {selectedCodes.length > 0
                ? ` Tienes ${selectedCodes.length} boleto(s) seleccionado(s).`
                : " Aún no has seleccionado boletos, puedes hacerlo antes o dentro de la compra."}
            </p>
          </div>
          <button type="button" className="btn btn--primary rifto-buy-cta__btn" onClick={openPurchaseModal}>
            <FontAwesomeIcon icon={faTicket} />
            <span>{selectedCodes.length > 0 ? "¡Compra ya!" : "¡Compra ya!"}</span>
          </button>
        </div>
      </section>

      {isPurchaseOpen && (
        <div
          className="rifto-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Compra de boletos"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closePurchaseModal();
          }}
        >
          <div className="rifto-modal" onMouseDown={(e) => e.stopPropagation()}>
            <div className="rifto-modal__header">
              <div>
                <p className="rifto-modal__eyebrow">Compra de boletos</p>
                <h2 className="rifto-modal__title">Completa tu pedido</h2>
              </div>
              <button
                type="button"
                className="rifto-modal__close"
                onClick={closePurchaseModal}
                aria-label="Cerrar ventana de compra"
              >
                <FontAwesomeIcon icon={faXmark} />
              </button>
            </div>

            <div className="rifto-modal__body">
              <OrderCheckout
                raffle={raffle}
                selectedCodes={selectedCodes}
                onRemoveCode={handleRemoveSelectedCode}
                onOrderCompleted={handleOrderCompleted}
              />
            </div>
          </div>
        </div>
      )}

      <style>{`
        .rifto-buy-cta {
          padding-top: 8px;
        }

        .rifto-buy-cta__card {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          background: linear-gradient(135deg, #f0fdf9 0%, #ffffff 60%);
          border-color: #bbf7d0;
        }

        .rifto-buy-cta__eyebrow,
        .rifto-modal__eyebrow {
          margin: 0 0 4px;
          font-size: 0.8rem;
          font-weight: 700;
          letter-spacing: 0.04em;
          text-transform: uppercase;
          color: var(--accent-primary-hover);
        }

        .rifto-buy-cta__title {
          margin: 0;
          font-size: 1.45rem;
          font-weight: 800;
          color: var(--text-primary);
        }

        .rifto-buy-cta__subtitle {
          margin: 6px 0 0;
          color: var(--text-secondary);
          font-size: 0.94rem;
          max-width: 720px;
        }

        .rifto-buy-cta__btn {
          min-width: 180px;
          height: 48px;
          font-size: 1rem;
          flex-shrink: 0;
        }

        .rifto-modal-overlay {
          position: fixed;
          inset: 0;
          z-index: 1000;
          background: rgba(15, 23, 42, 0.55);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          overflow-y: auto;
        }

        .rifto-modal {
          width: min(1120px, 100%);
          margin: auto;
          background: var(--bg-page);
          border-radius: var(--radius-lg);
          border: 1px solid var(--border-light);
          box-shadow: 0 20px 60px rgba(0, 0, 0, 0.25);
          animation: riftoModalIn 0.16s ease-out;
        }

        @keyframes riftoModalIn {
          from {
            opacity: 0;
            transform: translateY(8px) scale(0.99);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        .rifto-modal__header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 16px;
          padding: 20px 24px;
          border-bottom: 1px solid var(--border-light);
          background: var(--bg-surface);
          border-radius: var(--radius-lg) var(--radius-lg) 0 0;
          position: sticky;
          top: 0;
          z-index: 1;
        }

        .rifto-modal__title {
          margin: 0;
          font-size: 1.4rem;
          font-weight: 800;
          color: var(--text-primary);
        }

        .rifto-modal__close {
          width: 40px;
          height: 40px;
          border-radius: var(--radius-sm);
          border: 1px solid var(--border-light);
          background: var(--bg-subtle);
          color: var(--text-secondary);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 1rem;
          flex-shrink: 0;
        }

        .rifto-modal__close:hover {
          background: #e2e8f0;
          color: var(--text-primary);
        }

        .rifto-modal__body {
          padding: 8px 24px 24px;
        }

        /* Avoid double spacing when OrderCheckout (which has section-block) is inside modal */
        .rifto-modal__body .section-block {
          padding: 16px 0 0;
        }

        @media (max-width: 820px) {
          .rifto-buy-cta__card {
            flex-direction: column;
            align-items: flex-start;
          }

          .rifto-buy-cta__btn {
            width: 100%;
          }

          .rifto-modal-overlay {
            padding: 10px;
          }

          .rifto-modal__header {
            padding: 16px;
          }

          .rifto-modal__body {
            padding: 4px 16px 16px;
          }
        }
      `}</style>
    </div>
  );
}
