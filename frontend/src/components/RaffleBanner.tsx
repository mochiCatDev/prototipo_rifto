import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCalendarCheck,
  faTag,
  faBolt,
} from "@fortawesome/free-solid-svg-icons";
import type { Raffle } from "../types/rifto";

interface RaffleBannerProps {
  raffle: Raffle;
  onJumpToGrid: () => void;
  onBuyNow?: () => void;
}

function formatDrawDate(drawsAt?: string | null): string | null {
  if (!drawsAt) return null;
  const parsed = new Date(drawsAt);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString("es-EC", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

const DEFAULT_RAFFLE_IMAGE = "/rifa-default.svg";

function resolveBannerUrl(url?: string | null): string {
  const clean = (url || "").trim();
  if (!clean) return DEFAULT_RAFFLE_IMAGE;
  if (clean.toLowerCase().startsWith("file://")) return DEFAULT_RAFFLE_IMAGE;
  return clean;
}

export function RaffleBanner({ raffle, onJumpToGrid, onBuyNow }: RaffleBannerProps) {
  const formattedDate = formatDrawDate(raffle.draws_at);
  const formattedPrice = Number(raffle.ticket_price || 0).toFixed(2);
  const bannerSrc = resolveBannerUrl(raffle.banner_url);

  return (
    <section className="section-block" aria-label="Información del sorteo">
      <div className="card rifto-banner">
        <div className="rifto-banner__content">
          <span className="rifto-pill">
            <FontAwesomeIcon icon={faBolt} />
            <span>Sorteo oficial activo</span>
          </span>

          <h1 className="rifto-banner__title">{raffle.title}</h1>

          {raffle.subtitle && (
            <p className="rifto-banner__subtitle">{raffle.subtitle}</p>
          )}

          {raffle.description && (
            <p className="rifto-banner__desc">{raffle.description}</p>
          )}

          <div className="rifto-banner__meta">
            <div className="rifto-meta-chip">
              <FontAwesomeIcon icon={faTag} />
              <span>Valor por boleto:</span>
              <strong>${formattedPrice}</strong>
            </div>

            {formattedDate && (
              <div className="rifto-meta-chip">
                <FontAwesomeIcon icon={faCalendarCheck} />
                <span>Fecha de sorteo:</span>
                <strong>{formattedDate}</strong>
              </div>
            )}
          </div>

          <div className="rifto-banner__actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={onBuyNow ?? onJumpToGrid}
            >
              {onBuyNow ? "¡Compra ya!" : "Elegir mis boletos"}
            </button>
            {onBuyNow && (
              <button
                type="button"
                className="btn btn--ghost"
                onClick={onJumpToGrid}
              >
                Ver boletos
              </button>
            )}
          </div>
        </div>

        <div className="rifto-banner__media">
          <img
            src={bannerSrc}
            alt={raffle.title}
            className="rifto-banner__img"
            onError={(e) => {
              const img = e.currentTarget;
              if (img.src.endsWith(DEFAULT_RAFFLE_IMAGE)) return;
              img.src = DEFAULT_RAFFLE_IMAGE;
            }}
          />
        </div>
      </div>

      <style>{`
        .rifto-banner {
          display: grid;
          grid-template-columns: 1.35fr 1fr;
          gap: 28px;
          align-items: center;
          background: linear-gradient(135deg, #ffffff 0%, #f4fbf8 100%);
        }

        .rifto-banner:not(:has(.rifto-banner__media)) {
          grid-template-columns: 1fr;
        }

        .rifto-pill {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 6px 12px;
          border-radius: var(--radius-full);
          background-color: var(--accent-primary-soft);
          color: var(--accent-primary-hover);
          font-size: 0.82rem;
          font-weight: 700;
          letter-spacing: 0.02em;
        }

        .rifto-banner__title {
          margin: 14px 0 8px;
          font-size: clamp(1.75rem, 3.2vw, 2.5rem);
          line-height: 1.15;
          font-weight: 800;
          color: var(--text-primary);
        }

        .rifto-banner__subtitle {
          margin: 0 0 10px;
          font-size: 1.08rem;
          font-weight: 600;
          color: var(--text-secondary);
        }

        .rifto-banner__desc {
          margin: 0 0 18px;
          color: var(--text-secondary);
          font-size: 0.96rem;
        }

        .rifto-banner__meta {
          display: flex;
          flex-wrap: wrap;
          gap: 12px;
          margin-bottom: 22px;
        }

        .rifto-meta-chip {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 8px 14px;
          border-radius: var(--radius-sm);
          background-color: var(--bg-subtle);
          border: 1px solid var(--border-light);
          font-size: 0.9rem;
          color: var(--text-secondary);
        }

        .rifto-meta-chip strong {
          color: var(--text-primary);
        }

        .rifto-banner__actions {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 10px;
        }

        .rifto-banner__media {
          border-radius: var(--radius-md);
          overflow: hidden;
          border: 1px solid var(--border-light);
          box-shadow: var(--shadow-xs);
        }

        .rifto-banner__img {
          width: 100%;
          height: 280px;
          object-fit: cover;
        }

        @media (max-width: 820px) {
          .rifto-banner {
            grid-template-columns: 1fr;
          }

          .rifto-banner__img {
            height: 220px;
          }
        }
      `}</style>
    </section>
  );
}
