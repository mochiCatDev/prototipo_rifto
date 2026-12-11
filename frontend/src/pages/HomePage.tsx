import { useCallback, useEffect, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCircleExclamation,
  faRotateRight,
} from "@fortawesome/free-solid-svg-icons";
import { ApiError, riftoApi } from "../services/api";
import type { Raffle, Ticket } from "../types/rifto";
import { RaffleBanner } from "../components/RaffleBanner";
import { ProgressBar } from "../components/ProgressBar";
import { PrizesSection } from "../components/PrizesSection";
import { TicketGrid } from "../components/TicketGrid";
import { OrderCheckout } from "../components/OrderCheckout";

export function HomePage() {
  const [raffle, setRaffle] = useState<Raffle | null>(null);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [isLoadingRaffle, setIsLoadingRaffle] = useState(true);
  const [isLoadingTickets, setIsLoadingTickets] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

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

  const handleJumpToGrid = () => {
    const el = document.getElementById("grilla-boletos");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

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
      {errorMessage && (
        <div className="section-block">
          <div className="alert alert--error" role="alert">
            <FontAwesomeIcon icon={faCircleExclamation} />
            <span>{errorMessage}</span>
          </div>
        </div>
      )}

      <RaffleBanner raffle={raffle} onJumpToGrid={handleJumpToGrid} />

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
        isLoading={isLoadingTickets}
      />

      <OrderCheckout
        raffle={raffle}
        selectedCodes={selectedCodes}
        onRemoveCode={handleRemoveSelectedCode}
        onOrderCompleted={handleOrderCompleted}
      />
    </div>
  );
}
