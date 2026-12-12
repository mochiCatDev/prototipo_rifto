import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faTrophy } from "@fortawesome/free-solid-svg-icons";
import type { Prize } from "../types/rifto";

interface PrizesSectionProps {
  prizes: Prize[];
}

const DEFAULT_PRIZE_IMAGE = "/rifa-default.svg";

function resolvePrizeImage(url?: string | null): string {
  const clean = (url || "").trim();
  if (!clean) return DEFAULT_PRIZE_IMAGE;
  if (clean.toLowerCase().startsWith("file://")) return DEFAULT_PRIZE_IMAGE;
  if (
    clean.startsWith("http://") ||
    clean.startsWith("https://") ||
    clean.startsWith("data:image/")
  ) {
    return clean;
  }
  return DEFAULT_PRIZE_IMAGE;
}

export function PrizesSection({ prizes }: PrizesSectionProps) {
  if (!prizes.length) {
    return null;
  }

  return (
    <section className="section-block" aria-label="Premios del sorteo">
      <div className="card">
        <div className="rifto-prizes__head">
          <span className="rifto-prizes__icon">
            <FontAwesomeIcon icon={faTrophy} />
          </span>
          <div>
            <h2 className="rifto-prizes__title">Premios adicionales</h2>
            <p className="rifto-prizes__subtitle">
              Conoce los premios habilitados para esta edición.
            </p>
          </div>
        </div>

        <div className="rifto-prizes__grid">
          {prizes.map((prize, index) => {
            const imageSrc = resolvePrizeImage(prize.image_url);
            const position = prize.position ?? index + 1;
            return (
              <article key={prize.id ?? `${prize.title}-${index}`} className="rifto-prize-card">
                <img
                  src={imageSrc}
                  alt={prize.title}
                  className="rifto-prize-card__img"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (img.src.endsWith(DEFAULT_PRIZE_IMAGE)) return;
                    img.src = DEFAULT_PRIZE_IMAGE;
                  }}
                />
                <div className="rifto-prize-card__body">
                  <span className="rifto-prize-card__pos">
                    Premio {position}
                  </span>
                  <h3 className="rifto-prize-card__title">{prize.title}</h3>
                  {prize.description && (
                    <p className="rifto-prize-card__desc">{prize.description}</p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>

      <style>{`
        .rifto-prizes__head {
          display: flex;
          align-items: center;
          gap: 14px;
          margin-bottom: 20px;
        }

        .rifto-prizes__icon {
          width: 44px;
          height: 44px;
          border-radius: var(--radius-sm);
          background-color: var(--accent-primary-soft);
          color: var(--accent-primary-hover);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 1.15rem;
          flex-shrink: 0;
        }

        .rifto-prizes__title {
          margin: 0;
          font-size: 1.35rem;
          font-weight: 800;
        }

        .rifto-prizes__subtitle {
          margin: 2px 0 0;
          font-size: 0.9rem;
          color: var(--text-secondary);
        }

        .rifto-prizes__grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(230px, 1fr));
          gap: 16px;
        }

        .rifto-prize-card {
          border: 1px solid var(--border-light);
          border-radius: var(--radius-md);
          background-color: var(--bg-surface);
          overflow: hidden;
          box-shadow: var(--shadow-xs);
          display: flex;
          flex-direction: column;
        }

        .rifto-prize-card__img {
          width: 100%;
          height: 150px;
          object-fit: cover;
        }

        .rifto-prize-card__body {
          padding: 16px;
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .rifto-prize-card__pos {
          font-size: 0.78rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.04em;
          color: var(--accent-primary-hover);
        }

        .rifto-prize-card__title {
          margin: 0;
          font-size: 1.05rem;
          font-weight: 700;
          color: var(--text-primary);
        }

        .rifto-prize-card__desc {
          margin: 0;
          font-size: 0.88rem;
          color: var(--text-secondary);
        }
      `}</style>
    </section>
  );
}
