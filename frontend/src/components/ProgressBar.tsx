import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChartSimple } from "@fortawesome/free-solid-svg-icons";

interface ProgressBarProps {
  totalTickets: number;
  assignedTickets: number;
  availableTickets: number;
}

export function ProgressBar({
  totalTickets,
  assignedTickets,
  availableTickets,
}: ProgressBarProps) {
  const safeTotal = Math.max(1, totalTickets);
  const safeAssigned = Math.min(safeTotal, Math.max(0, assignedTickets));
  const percentage = Math.min(
    100,
    Math.round((safeAssigned / safeTotal) * 100),
  );

  return (
    <section className="section-block" aria-label="Progreso de disponibilidad">
      <div className="card rifto-progress">
        <div className="rifto-progress__header">
          <div className="rifto-progress__label">
            <FontAwesomeIcon icon={faChartSimple} />
            <span>Disponibilidad de boletos</span>
          </div>
          <span className="rifto-progress__pct">{percentage}% asignados</span>
        </div>

        <div
          className="rifto-progress__track"
          role="progressbar"
          aria-valuenow={percentage}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="rifto-progress__fill"
            style={{ width: `${percentage}%` }}
          />
        </div>

        <div className="rifto-progress__stats">
          <span>
            Disponibles: <strong>{availableTickets}</strong>
          </span>
          <span>
            Asignados: <strong>{safeAssigned}</strong>
          </span>
          <span>
            Total emisión: <strong>{totalTickets}</strong>
          </span>
        </div>
      </div>

      <style>{`
        .rifto-progress__header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 12px;
        }

        .rifto-progress__label {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          font-weight: 700;
          color: var(--text-primary);
        }

        .rifto-progress__pct {
          font-weight: 800;
          color: var(--accent-primary-hover);
          font-size: 0.95rem;
        }

        .rifto-progress__track {
          width: 100%;
          height: 14px;
          border-radius: var(--radius-full);
          background-color: var(--bg-subtle);
          overflow: hidden;
          border: 1px solid var(--border-light);
        }

        .rifto-progress__fill {
          height: 100%;
          border-radius: var(--radius-full);
          background: linear-gradient(90deg, var(--accent-primary) 0%, #34d399 100%);
          transition: width 0.35s ease;
        }

        .rifto-progress__stats {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          gap: 12px;
          margin-top: 12px;
          font-size: 0.88rem;
          color: var(--text-secondary);
        }

        .rifto-progress__stats strong {
          color: var(--text-primary);
        }
      `}</style>
    </section>
  );
}
