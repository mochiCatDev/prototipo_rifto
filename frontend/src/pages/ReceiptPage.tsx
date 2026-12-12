import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faMagnifyingGlass,
  faCircleCheck,
  faCircleXmark,
  faReceipt,
} from "@fortawesome/free-solid-svg-icons";
import { ApiError, riftoApi } from "../services/api";
import type { OrderReceipt } from "../types/rifto";

export function ReceiptPage() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();

  const [queryCode, setQueryCode] = useState(code ?? "");
  const [receipt, setReceipt] = useState<OrderReceipt | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const lookupReceipt = useCallback(async (targetCode: string) => {
    const trimmed = targetCode.trim();
    if (!trimmed) {
      setErrorMessage(
        "Ingresa un código de comprobante para realizar la consulta.",
      );
      setReceipt(null);
      return;
    }

    setErrorMessage(null);
    setIsLoading(true);
    try {
      const data = await riftoApi.getOrderByReceiptCode(trimmed);
      setReceipt(data);
    } catch (err) {
      setReceipt(null);
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("No se pudo consultar el comprobante.");
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (code) {
      setQueryCode(code);
      void lookupReceipt(code);
    }
  }, [code, lookupReceipt]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = queryCode.trim();
    if (!clean) {
      setErrorMessage(
        "Ingresa un código de comprobante para realizar la consulta.",
      );
      return;
    }
    navigate(`/comprobante/${encodeURIComponent(clean)}`);
    void lookupReceipt(clean);
  };

  return (
    <div className="container container--narrow section-block">
      <div className="card">
        <div className="rifto-receipt-page__head">
          <span className="rifto-receipt-page__icon">
            <FontAwesomeIcon icon={faReceipt} />
          </span>
          <div>
            <h1 className="rifto-receipt-page__title">
              Consulta de comprobante
            </h1>
            <p className="rifto-receipt-page__subtitle">
              Verifica el estado de tu orden y los boletos registrados.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSearchSubmit}
          className="rifto-receipt-page__form"
        >
          <input
            type="text"
            className="form-input rifto-receipt-page__input"
            placeholder="Ingresa el código de comprobante..."
            value={queryCode}
            onChange={(e) => setQueryCode(e.target.value)}
            aria-label="Código de comprobante"
          />
          <button
            type="submit"
            className="btn btn--primary"
            disabled={isLoading}
          >
            <FontAwesomeIcon icon={faMagnifyingGlass} />
            <span>{isLoading ? "Consultando..." : "Consultar"}</span>
          </button>
        </form>

        {errorMessage && (
          <div
            className="alert alert--error rifto-receipt-page__alert"
            role="alert"
          >
            <FontAwesomeIcon icon={faCircleXmark} />
            <span>{errorMessage}</span>
          </div>
        )}

        {receipt && (
          <div className="rifto-receipt-detail">
            <div className="rifto-receipt-detail__top">
              <div>
                <span className="rifto-receipt-detail__label">Código</span>
                <div className="rifto-receipt-detail__code">
                  {receipt.receipt_code}
                </div>
              </div>

              <span
                className={`rifto-status-pill ${
                  receipt.payment_status === "approved"
                    ? "rifto-status-pill--approved"
                    : "rifto-status-pill--rejected"
                }`}
              >
                <FontAwesomeIcon
                  icon={
                    receipt.payment_status === "approved"
                      ? faCircleCheck
                      : faCircleXmark
                  }
                />
                <span>
                  {receipt.payment_status === "approved"
                    ? "Aprobado"
                    : "Rechazado"}
                </span>
              </span>
            </div>

            <dl className="rifto-receipt-dl">
              <div>
                <dt>Participante</dt>
                <dd>{receipt.buyer_name || "—"}</dd>
              </div>
              <div>
                <dt>Correo</dt>
                <dd>{receipt.buyer_email || "—"}</dd>
              </div>
              {receipt.buyer_phone && (
                <div>
                  <dt>Teléfono</dt>
                  <dd>{receipt.buyer_phone}</dd>
                </div>
              )}
              <div>
                <dt>Total</dt>
                <dd>${Number(receipt.total_amount || 0).toFixed(2)}</dd>
              </div>
            </dl>

            <div className="rifto-receipt-tickets">
              <span className="rifto-receipt-detail__label">
                Boletos asociados
              </span>
              {receipt.ticket_codes.length > 0 ? (
                <div className="rifto-receipt-tickets__list">
                  {receipt.ticket_codes.map((ticketCode) => (
                    <span key={ticketCode} className="rifto-receipt-ticket-tag">
                      {ticketCode}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="rifto-receipt-tickets__empty">
                  No hay boletos asignados en esta orden.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      <style>{`
        .rifto-receipt-page__head {
          display: flex;
          align-items: center;
          gap: 14px;
          margin-bottom: 20px;
        }

        .rifto-receipt-page__icon {
          width: 46px;
          height: 46px;
          border-radius: var(--radius-sm);
          background-color: var(--accent-primary-soft);
          color: var(--accent-primary-hover);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 1.2rem;
          flex-shrink: 0;
        }

        .rifto-receipt-page__title {
          margin: 0;
          font-size: 1.45rem;
          font-weight: 800;
        }

        .rifto-receipt-page__subtitle {
          margin: 3px 0 0;
          font-size: 0.92rem;
          color: var(--text-secondary);
        }

        .rifto-receipt-page__form {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
        }

        .rifto-receipt-page__input {
          flex: 1 1 240px;
          font-family: var(--font-mono);
        }

        .rifto-receipt-page__alert {
          margin-top: 16px;
        }

        .rifto-receipt-detail {
          margin-top: 22px;
          padding-top: 20px;
          border-top: 1px solid var(--border-light);
          display: flex;
          flex-direction: column;
          gap: 18px;
        }

        .rifto-receipt-detail__top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          flex-wrap: wrap;
        }

        .rifto-receipt-detail__label {
          display: block;
          font-size: 0.8rem;
          text-transform: uppercase;
          letter-spacing: 0.04em;
          font-weight: 700;
          color: var(--text-muted);
          margin-bottom: 4px;
        }

        .rifto-receipt-detail__code {
          font-family: var(--font-mono);
          font-size: 1.05rem;
          font-weight: 800;
          color: var(--text-primary);
        }

        .rifto-status-pill {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 6px 12px;
          border-radius: var(--radius-full);
          font-size: 0.85rem;
          font-weight: 700;
        }

        .rifto-status-pill--approved {
          background-color: var(--accent-primary-soft);
          color: var(--accent-primary-hover);
        }

        .rifto-status-pill--rejected {
          background-color: var(--danger-bg);
          color: var(--danger-text);
        }

        .rifto-receipt-dl {
          margin: 0;
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
          gap: 14px;
          background-color: var(--bg-subtle);
          padding: 16px;
          border-radius: var(--radius-md);
          border: 1px solid var(--border-light);
        }

        .rifto-receipt-dl dt {
          font-size: 0.8rem;
          color: var(--text-muted);
          margin-bottom: 2px;
        }

        .rifto-receipt-dl dd {
          margin: 0;
          font-weight: 600;
          color: var(--text-primary);
        }

        .rifto-receipt-tickets__list {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin-top: 6px;
        }

        .rifto-receipt-ticket-tag {
          padding: 6px 11px;
          border-radius: var(--radius-xs);
          background-color: var(--ticket-selected-bg);
          color: var(--text-inverse);
          font-family: var(--font-mono);
          font-size: 0.86rem;
          font-weight: 700;
        }

        .rifto-receipt-tickets__empty {
          margin: 4px 0 0;
          color: var(--text-secondary);
          font-size: 0.9rem;
        }
      `}</style>
    </div>
  );
}
