import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCartShopping,
  faCircleCheck,
  faCircleXmark,
  faCopy,
  faCheck,
  faArrowUpRightFromSquare,
  faXmark,
  faSpinner,
} from "@fortawesome/free-solid-svg-icons";
import { ApiError, riftoApi } from "../services/api";
import type { OrderReceipt, Raffle } from "../types/rifto";

interface OrderCheckoutProps {
  raffle: Raffle;
  selectedCodes: string[];
  onRemoveCode: (code: string) => void;
  onOrderCompleted: () => Promise<void> | void;
}

const PROCESSING_STEPS = [
  "Cargando solicitud de compra...",
  "Verificando disponibilidad de boletos...",
  "Registrando orden y generando comprobante...",
];

export function OrderCheckout({
  raffle,
  selectedCodes,
  onRemoveCode,
  onOrderCompleted,
}: OrderCheckoutProps) {
  const [buyerName, setBuyerName] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<OrderReceipt | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const unitPrice = Number(raffle.ticket_price || 0);
  const totalAmount = selectedCodes.length * unitPrice;

  useEffect(() => {
    if (!isSubmitting) {
      setStepIndex(0);
      return;
    }

    const timer = window.setInterval(() => {
      setStepIndex((prev) => (prev + 1) % PROCESSING_STEPS.length);
    }, 900);

    return () => window.clearInterval(timer);
  }, [isSubmitting]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setReceipt(null);

    if (!selectedCodes.length) {
      setErrorMessage("Selecciona al menos un boleto antes de continuar.");
      return;
    }

    if (!buyerName.trim() || !buyerEmail.trim()) {
      setErrorMessage(
        "Completa tu nombre y correo electrónico para procesar la compra.",
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await riftoApi.createOrder({
        raffle_id: raffle.id,
        buyer_name: buyerName.trim(),
        buyer_email: buyerEmail.trim(),
        buyer_phone: buyerPhone.trim() || undefined,
        ticket_codes: selectedCodes,
      });

      setReceipt(created);
      await onOrderCompleted();
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage(
          "No se pudo completar la compra. Revisa la selección e inténtalo nuevamente.",
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyReceipt = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setCopiedCode(false);
    }
  };

  const isApproved = receipt?.payment_status === "approved";

  return (
    <section
      id="resumen-compra"
      className="section-block"
      aria-label="Resumen de compra"
    >
      <div className="card rifto-checkout">
        <div className="rifto-checkout__grid">
          <div className="rifto-checkout__main">
            <div className="rifto-checkout__header">
              <span className="rifto-checkout__icon">
                <FontAwesomeIcon icon={faCartShopping} />
              </span>
              <div>
                <h2 className="rifto-checkout__title">
                  Resumen y confirmación de orden
                </h2>
                <p className="rifto-checkout__subtitle">
                  Completa tus datos para enviar la solicitud y validar tus
                  boletos.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="rifto-checkout__form">
              <div className="form-grid">
                <div className="form-field">
                  <label htmlFor="buyer_name" className="form-label">
                    Nombre completo
                  </label>
                  <input
                    id="buyer_name"
                    type="text"
                    className="form-input"
                    placeholder="Ej. Valeria Mendoza"
                    value={buyerName}
                    onChange={(e) => setBuyerName(e.target.value)}
                    disabled={isSubmitting}
                    required
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="buyer_email" className="form-label">
                    Correo electrónico
                  </label>
                  <input
                    id="buyer_email"
                    type="email"
                    className="form-input"
                    placeholder="correo@ejemplo.com"
                    value={buyerEmail}
                    onChange={(e) => setBuyerEmail(e.target.value)}
                    disabled={isSubmitting}
                    required
                  />
                </div>

                <div className="form-field form-field--full">
                  <label htmlFor="buyer_phone" className="form-label">
                    Teléfono / WhatsApp
                  </label>
                  <input
                    id="buyer_phone"
                    type="tel"
                    className="form-input"
                    placeholder="0999999999"
                    value={buyerPhone}
                    onChange={(e) => setBuyerPhone(e.target.value)}
                    disabled={isSubmitting}
                  />
                </div>
              </div>

              {isSubmitting && (
                <div
                  className="rifto-loading-box"
                  role="status"
                  aria-live="polite"
                >
                  <span className="rifto-spinner">
                    <FontAwesomeIcon icon={faSpinner} spin />
                  </span>
                  <div className="rifto-loading-box__text">
                    <strong>Procesando solicitud</strong>
                    <span>{PROCESSING_STEPS[stepIndex]}</span>
                  </div>
                </div>
              )}

              {errorMessage && !isSubmitting && (
                <div
                  className="alert alert--error rifto-checkout__alert"
                  role="alert"
                >
                  <FontAwesomeIcon icon={faCircleXmark} />
                  <div>
                    <strong>No se pudo completar la compra:</strong>{" "}
                    {errorMessage}
                  </div>
                </div>
              )}

              <div className="rifto-checkout__submit">
                <button
                  type="submit"
                  className="btn btn--primary"
                  disabled={isSubmitting || selectedCodes.length === 0}
                >
                  {isSubmitting ? "Cargando solicitud..." : "Solicitar boletos"}
                </button>
              </div>
            </form>
          </div>

          <aside className="rifto-summary-box">
            <h3 className="rifto-summary-box__title">Detalle de boletos</h3>

            {selectedCodes.length === 0 ? (
              <p className="rifto-summary-box__empty">
                Aún no has seleccionado boletos en la grilla.
              </p>
            ) : (
              <div className="rifto-selected-chips">
                {selectedCodes.map((code) => (
                  <span key={code} className="rifto-selected-chip">
                    <span>{code}</span>
                    <button
                      type="button"
                      aria-label={`Quitar boleto ${code}`}
                      disabled={isSubmitting}
                      onClick={() => onRemoveCode(code)}
                      className="rifto-selected-chip__remove"
                    >
                      <FontAwesomeIcon icon={faXmark} />
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className="rifto-summary-lines">
              <div className="rifto-summary-line">
                <span>Cantidad de boletos</span>
                <strong>{selectedCodes.length}</strong>
              </div>
              <div className="rifto-summary-line">
                <span>Precio unitario</span>
                <strong>${unitPrice.toFixed(2)}</strong>
              </div>
              <div className="rifto-summary-line rifto-summary-line--total">
                <span>Total a pagar</span>
                <strong>${totalAmount.toFixed(2)}</strong>
              </div>
            </div>
          </aside>
        </div>

        {receipt && !isSubmitting && (
          <div
            className={`rifto-receipt-banner ${
              isApproved
                ? "rifto-receipt-banner--approved"
                : "rifto-receipt-banner--rejected"
            }`}
          >
            <div className="rifto-receipt-banner__top">
              <div className="rifto-receipt-banner__status">
                <FontAwesomeIcon
                  icon={isApproved ? faCircleCheck : faCircleXmark}
                />
                <span>
                  {isApproved
                    ? "Todo en orden: tus boletos fueron asignados correctamente"
                    : "La solicitud no fue aprobada; los boletos no quedaron asignados"}
                </span>
              </div>

              {receipt.receipt_code && (
                <div className="rifto-receipt-code-box">
                  <span className="rifto-receipt-code-box__label">
                    Comprobante:
                  </span>
                  <code className="rifto-receipt-code-box__value">
                    {receipt.receipt_code}
                  </code>
                  <button
                    type="button"
                    className="btn btn--secondary rifto-copy-btn"
                    onClick={() => handleCopyReceipt(receipt.receipt_code)}
                  >
                    <FontAwesomeIcon icon={copiedCode ? faCheck : faCopy} />
                    <span>{copiedCode ? "Copiado" : "Copiar"}</span>
                  </button>
                </div>
              )}
            </div>

            <div className="rifto-receipt-banner__footer">
              <span>
                Total:{" "}
                <strong>${Number(receipt.total_amount || 0).toFixed(2)}</strong>
              </span>
              {receipt.receipt_code && (
                <Link
                  to={`/comprobante/${encodeURIComponent(receipt.receipt_code)}`}
                  className="btn btn--dark rifto-receipt-link"
                >
                  <span>Ver comprobante completo</span>
                  <FontAwesomeIcon icon={faArrowUpRightFromSquare} />
                </Link>
              )}
            </div>
          </div>
        )}
      </div>

      <style>{`
        .rifto-checkout__header {
          display: flex;
          align-items: center;
          gap: 14px;
          margin-bottom: 22px;
        }

        .rifto-checkout__icon {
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

        .rifto-checkout__title {
          margin: 0;
          font-size: 1.35rem;
          font-weight: 800;
        }

        .rifto-checkout__subtitle {
          margin: 2px 0 0;
          font-size: 0.9rem;
          color: var(--text-secondary);
        }

        .rifto-checkout__grid {
          display: grid;
          grid-template-columns: 1.35fr 1fr;
          gap: 24px;
          align-items: stretch;
        }

        .rifto-checkout__main {
          display: flex;
          flex-direction: column;
          min-width: 0;
        }

        .rifto-loading-box {
          margin-top: 16px;
          padding: 14px 16px;
          border-radius: var(--radius-md);
          background-color: var(--accent-primary-soft);
          border: 1px solid #a7f3d0;
          display: flex;
          align-items: center;
          gap: 12px;
          color: #065f46;
        }

        .rifto-spinner {
          font-size: 1.25rem;
          color: var(--accent-primary-hover);
        }

        .rifto-loading-box__text {
          display: flex;
          flex-direction: column;
          font-size: 0.9rem;
        }

        .rifto-loading-box__text span {
          font-size: 0.84rem;
          opacity: 0.9;
        }

        .rifto-checkout__alert {
          margin-top: 16px;
        }

        .rifto-checkout__submit {
          margin-top: 20px;
        }

        .rifto-summary-box {
          display: flex;
          flex-direction: column;
          align-self: stretch;
          height: 100%;
          background-color: var(--bg-subtle);
          border: 1px solid var(--border-light);
          border-radius: var(--radius-md);
          padding: 18px;
        }

        .rifto-summary-box__title {
          margin: 0 0 12px;
          font-size: 1rem;
          font-weight: 700;
        }

        .rifto-summary-box__empty {
          margin: 0 0 14px;
          font-size: 0.9rem;
          color: var(--text-secondary);
        }

        .rifto-selected-chips {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin-bottom: 16px;
        }

        .rifto-selected-chip {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 5px 10px;
          border-radius: var(--radius-xs);
          background-color: var(--ticket-selected-bg);
          color: var(--text-inverse);
          font-family: var(--font-mono);
          font-size: 0.84rem;
          font-weight: 700;
        }

        .rifto-selected-chip__remove {
          background: transparent;
          border: none;
          color: inherit;
          padding: 0;
          display: inline-flex;
          align-items: center;
          font-size: 0.82rem;
        }

        .rifto-summary-lines {
          flex: 1;
          border-top: 1px solid var(--border-light);
          padding-top: 12px;
          display: flex;
          flex-direction: column;
          gap: 8px;
          font-size: 0.92rem;
        }

        .rifto-summary-line {
          display: flex;
          justify-content: space-between;
          color: var(--text-secondary);
        }

        .rifto-summary-line strong {
          color: var(--text-primary);
        }

        .rifto-summary-line--total {
          border-top: 1px solid var(--border-light);
          padding-top: 10px;
          margin-top: auto;
          font-size: 1.05rem;
          color: var(--text-primary);
        }

        .rifto-receipt-banner {
          margin-top: 24px;
          padding: 18px;
          border-radius: var(--radius-md);
          border: 1px solid transparent;
          display: flex;
          flex-direction: column;
          gap: 14px;
        }

        .rifto-receipt-banner--approved {
          background-color: var(--accent-primary-soft);
          border-color: #a7f3d0;
        }

        .rifto-receipt-banner--rejected {
          background-color: var(--danger-bg);
          border-color: var(--danger-border);
        }

        .rifto-receipt-banner__top {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }

        .rifto-receipt-banner__status {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          font-weight: 700;
          font-size: 1rem;
        }

        .rifto-receipt-code-box {
          display: inline-flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 8px;
          background-color: var(--bg-surface);
          padding: 6px 10px;
          border-radius: var(--radius-sm);
          border: 1px solid var(--border-light);
        }

        .rifto-receipt-code-box__label {
          font-size: 0.84rem;
          color: var(--text-secondary);
        }

        .rifto-receipt-code-box__value {
          font-family: var(--font-mono);
          font-weight: 700;
          font-size: 0.9rem;
          color: var(--text-primary);
        }

        .rifto-copy-btn,
        .rifto-receipt-link {
          height: 34px;
          padding: 0 12px;
          font-size: 0.84rem;
        }

        .rifto-receipt-banner__footer {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          font-size: 0.92rem;
        }

        @media (max-width: 820px) {
          .rifto-checkout__grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </section>
  );
}
