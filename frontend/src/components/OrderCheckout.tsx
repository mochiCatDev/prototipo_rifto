import { useCallback, useEffect, useRef, useState } from "react";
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
  faTriangleExclamation,
  faBank,
  faFileInvoiceDollar,
} from "@fortawesome/free-solid-svg-icons";
import { ApiError, riftoApi } from "../services/api";
import type { OrderReceipt, Raffle } from "../types/rifto";

interface OrderCheckoutProps {
  raffle: Raffle;
  selectedCodes: string[];
  onRemoveCode: (code: string) => void;
  onOrderCompleted: () => Promise<void> | void;
}

const MIN_SUCCESS_MS = 3000;
const MIN_REJECTED_MS = 5000;

const SIMULATION_STEPS = [
  { text: "Enviando solicitud de compra...", delay: 600 },
  { text: "Verificando cuenta bancaria del comprador...", delay: 1200 },
  { text: "Procesando transferencia...", delay: 1400 },
  { text: "Confirmando disponibilidad de boletos...", delay: 1000 },
];

type OrderResult = "idle" | "approved" | "rejected" | "error";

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
  const [orderResult, setOrderResult] = useState<OrderResult>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<OrderReceipt | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [simulationStep, setSimulationStep] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [simulationTimer, setSimulationTimer] = useState<ReturnType<typeof setTimeout> | null>(null);
  const [rejectedTickets, setRejectedTickets] = useState<string[]>([]);

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(0);

  const unitPrice = Number(raffle.ticket_price || 0);
  const totalAmount = selectedCodes.length * unitPrice;

  const showResultModal = modalOpen && Boolean(receipt);

  const cleanupTimer = useCallback(() => {
    if (simulationTimer) {
      clearTimeout(simulationTimer);
      setSimulationTimer(null);
    }
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, [simulationTimer]);

  useEffect(() => {
    return cleanupTimer;
  }, [cleanupTimer]);

  const advanceSimulation = () => {
    setSimulationStep((prev) => (prev + 1) % SIMULATION_STEPS.length);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    cleanupTimer();
    setErrorMessage(null);
    setReceipt(null);
    setOrderResult("idle");
    setSimulationStep(0);
    setModalOpen(false);
    setRejectedTickets([]);
    startTimeRef.current = Date.now();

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
    intervalRef.current = window.setInterval(advanceSimulation, 900);

    try {
      const created = await riftoApi.createOrder({
        raffle_id: raffle.id,
        buyer_name: buyerName.trim(),
        buyer_email: buyerEmail.trim(),
        buyer_phone: buyerPhone.trim() || undefined,
        ticket_codes: selectedCodes,
      });

      setReceipt(created);
      const result: OrderResult =
        created.payment_status === "approved" ? "approved" : "rejected";

      const elapsed = Date.now() - startTimeRef.current;
      const minWait = result === "rejected" ? MIN_REJECTED_MS : MIN_SUCCESS_MS;
      const waitMs = Math.max(0, minWait - elapsed);

      const timer = window.setTimeout(() => {
        setOrderResult(result);
        setIsSubmitting(false);
        if (intervalRef.current) {
          clearInterval(intervalRef.current);
          intervalRef.current = null;
        }
        if (result === "approved") {
          void onOrderCompleted();
        }
        setModalOpen(true);
      }, waitMs);

      setSimulationTimer(timer);
    } catch (err) {
      const elapsed = Date.now() - startTimeRef.current;
      const waitMs = Math.max(0, MIN_REJECTED_MS - elapsed);

      const timer = window.setTimeout(() => {
        if (err instanceof ApiError) {
          if (err.status === 409) {
            setOrderResult("rejected");
            setErrorMessage(
              "Uno o más boletos ya fueron asignados a otro comprador en este instante. Por favor selecciona otros boletos disponibles.",
            );
          } else {
            setOrderResult("error");
            setErrorMessage(err.message);
          }
        } else {
          setOrderResult("error");
          setErrorMessage(
            "No se pudo completar la compra. Revisa la selección e inténtalo nuevamente.",
          );
        }
        setIsSubmitting(false);
        if (intervalRef.current) {
          clearInterval(intervalRef.current);
          intervalRef.current = null;
        }
        setModalOpen(true);
      }, waitMs);

      setSimulationTimer(timer);
    }
  };

  const handleCloseModal = () => {
    setModalOpen(false);
    setOrderResult("idle");
    setReceipt(null);
    setErrorMessage(null);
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

              {isSubmitting && orderResult === "idle" && (
                <div
                  className="rifto-loading-box rifto-loading-box--active"
                  role="status"
                  aria-live="polite"
                >
                  <div className="rifto-loader-circle">
                    <div className="rifto-loader-ring"></div>
                    <div className="rifto-loader-ring rifto-loader-ring--delayed"></div>
                  </div>
                  <div className="rifto-loading-box__text">
                    <strong>Procesando tu compra</strong>
                    <span>
                      {SIMULATION_STEPS[simulationStep]?.text ??
                        "Verificando transferencia..."}
                    </span>
                  </div>
                  <div className="rifto-loading-hint">
                    Este proceso puede tomar unos segundos por seguridad.
                  </div>
                </div>
              )}

              {!isSubmitting && errorMessage && orderResult !== "idle" && (
                <div
                  className={`alert alert--error rifto-checkout__alert ${
                    orderResult === "rejected"
                      ? "rifto-checkout__alert--rejected"
                      : ""
                  }`}
                  role="alert"
                >
                  <FontAwesomeIcon
                    icon={
                      orderResult === "rejected"
                        ? faTriangleExclamation
                        : faCircleXmark
                    }
                  />
                  <div>
                    <strong>
                      {orderResult === "rejected"
                        ? "Compra rechazada por el sistema"
                        : "No se pudo completar la compra:"}
                    </strong>{" "}
                    {errorMessage}
                  </div>
                </div>
              )}

              {!isSubmitting && !errorMessage && orderResult === "idle" && (
                <div className="rifto-checkout__submit">
                  <button
                    type="submit"
                    className="btn btn--primary"
                    disabled={selectedCodes.length === 0}
                  >
                    Solicitar boletos
                  </button>
                </div>
              )}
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

        {showResultModal && (
          <div
            className="rifto-modal-overlay"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                handleCloseModal();
              }
            }}
          >
            <div
              className={`rifto-modal ${
                orderResult === "approved"
                  ? "rifto-modal--approved"
                  : orderResult === "rejected"
                    ? "rifto-modal--rejected"
                    : "rifto-modal--error"
              }`}
              role="dialog"
              aria-modal="true"
              aria-labelledby="rifto-modal-title"
            >
              <div className="rifto-modal__header">
                <div className="rifto-modal__icon">
                  <FontAwesomeIcon
                    icon={
                      orderResult === "approved"
                        ? faCircleCheck
                        : orderResult === "rejected"
                          ? faCircleXmark
                          : faTriangleExclamation
                    }
                  />
                </div>
                <div>
                  <span className="rifto-modal__kicker">
                    {orderResult === "approved"
                      ? "Compra confirmada"
                      : orderResult === "rejected"
                        ? "Compra rechazada"
                        : "Resultado de la compra"}
                  </span>
                  <h3 id="rifto-modal-title" className="rifto-modal__title">
                    {orderResult === "approved"
                      ? "¡Tus boletos fueron asignados!"
                      : orderResult === "rejected"
                        ? "La compra no se pudo completar"
                        : "Ocurrió un error"}
                  </h3>
                </div>
                <button
                  type="button"
                  className="rifto-modal__close"
                  onClick={handleCloseModal}
                  aria-label="Cerrar detalle"
                >
                  <FontAwesomeIcon icon={faXmark} />
                </button>
              </div>

              <div className="rifto-modal__body">
                {orderResult === "approved" && receipt && (
                  <>
                    <div className="rifto-modal-detail">
                      <span className="rifto-modal-detail__label">
                        <FontAwesomeIcon icon={faBank} /> Estado
                      </span>
                      <span className="rifto-modal-detail__value rifto-status--approved">
                        Aprobada
                      </span>
                    </div>
                    <div className="rifto-modal-detail">
                      <span className="rifto-modal-detail__label">
                        <FontAwesomeIcon icon={faFileInvoiceDollar} /> Comprobante
                      </span>
                      <span className="rifto-modal-detail__value">
                        {receipt.receipt_code}
                      </span>
                    </div>
                    <div className="rifto-modal-detail">
                      <span className="rifto-modal-detail__label">Participante</span>
                      <span className="rifto-modal-detail__value">
                        {receipt.buyer_name}
                      </span>
                    </div>
                    <div className="rifto-modal-detail">
                      <span className="rifto-modal-detail__label">Correo</span>
                      <span className="rifto-modal-detail__value">
                        {receipt.buyer_email}
                      </span>
                    </div>
                    <div className="rifto-modal-detail">
                      <span className="rifto-modal-detail__label">Rifa</span>
                      <span className="rifto-modal-detail__value">
                        #{raffle.id} · {raffle.title}
                      </span>
                    </div>
                    <div className="rifto-modal-detail">
                      <span className="rifto-modal-detail__label">Boletos</span>
                      <span className="rifto-modal-detail__value">
                        {receipt.ticket_codes.join(", ")}
                      </span>
                    </div>
                    <div className="rifto-modal-detail rifto-modal-detail--total">
                      <span className="rifto-modal-detail__label">Total pagado</span>
                      <span className="rifto-modal-detail__value">
                        ${Number(receipt.total_amount || 0).toFixed(2)}
                      </span>
                    </div>
                  </>
                )}

                {orderResult === "rejected" && (
                  <>
                    <div className="rifto-modal-detail rifto-modal-detail--rejected">
                      <span className="rifto-modal-detail__label">
                        <FontAwesomeIcon icon={faTriangleExclamation} /> Motivo
                      </span>
                      <span className="rifto-modal-detail__value">
                        {errorMessage ??
                          "Uno o más boletos ya fueron asignados a otro comprador."}
                      </span>
                    </div>
                    <p className="rifto-modal__note">
                      Los boletos no quedaron asignados. Puedes intentar con
                      otros disponibles.
                    </p>
                  </>
                )}

                {orderResult === "error" && (
                  <div className="rifto-modal-detail rifto-modal-detail--error">
                    <span className="rifto-modal-detail__label">
                      <FontAwesomeIcon icon={faCircleXmark} /> Error
                    </span>
                    <span className="rifto-modal-detail__value">
                      {errorMessage ?? "No se pudo procesar la solicitud."}
                    </span>
                  </div>
                )}
              </div>

              <div className="rifto-modal__actions">
                {orderResult === "approved" && receipt?.receipt_code && (
                  <>
                    <button
                      type="button"
                      className="btn btn--secondary rifto-copy-btn"
                      onClick={() => handleCopyReceipt(receipt.receipt_code)}
                    >
                      <FontAwesomeIcon icon={copiedCode ? faCheck : faCopy} />
                      <span>{copiedCode ? "Copiado" : "Copiar comprobante"}</span>
                    </button>
                    <Link
                      to={`/comprobante/${encodeURIComponent(receipt.receipt_code)}`}
                      className="btn btn--dark rifto-receipt-link"
                    >
                      <FontAwesomeIcon icon={faArrowUpRightFromSquare} />
                      <span>Ver comprobante completo</span>
                    </Link>
                  </>
                )}
                {orderResult !== "approved" && (
                  <button
                    type="button"
                    className="btn btn--secondary rifto-retry-btn"
                    onClick={handleCloseModal}
                  >
                    <FontAwesomeIcon icon={faArrowUpRightFromSquare} />
                    <span>
                      {orderResult === "rejected"
                        ? "Intentar con otros boletos"
                        : "Intentar nuevamente"}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn--primary rifto-modal__close-btn"
                  onClick={handleCloseModal}
                >
                  Cerrar
                </button>
              </div>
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
          padding: 16px 18px;
          border-radius: var(--radius-md);
          background-color: var(--accent-primary-soft);
          border: 1px solid #a7f3d0;
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 10px;
          color: #065f46;
          animation: rifto-loading-fade 0.4s ease-out;
        }

        .rifto-loader-circle {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          position: relative;
          width: 44px;
          height: 44px;
        }

        .rifto-loader-ring {
          position: absolute;
          inset: 0;
          border: 3px solid transparent;
          border-top-color: var(--accent-primary-hover);
          border-radius: 50%;
          animation: rifto-loader-spin 1s linear infinite;
        }

        .rifto-loader-ring--delayed {
          border-top-color: #34d399;
          animation-duration: 1.4s;
          animation-delay: 0.2s;
          opacity: 0.6;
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

        .rifto-loading-hint {
          font-size: 0.78rem;
          opacity: 0.75;
          margin-top: 4px;
          font-style: italic;
        }

        .rifto-checkout__alert {
          margin-top: 16px;
        }

        .rifto-checkout__alert--rejected {
          background-color: var(--danger-bg);
          border-color: var(--danger-border);
          color: var(--danger-text);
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

        /* Modal */
        .rifto-modal-overlay {
          position: fixed;
          inset: 0;
          z-index: 1200;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px;
          background-color: rgba(15, 20, 25, 0.55);
          animation: rifto-modal-fade 0.3s ease-out;
        }

        .rifto-modal {
          width: min(520px, 92%);
          max-height: 85vh;
          overflow-y: auto;
          padding: 24px;
          border-radius: var(--radius-lg);
          background-color: var(--bg-surface);
          box-shadow: 0 24px 70px rgba(0, 0, 0, 0.3);
          animation: rifto-modal-slide 0.4s ease-out;
          border: 1px solid var(--border-light);
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .rifto-modal--approved {
          border-color: #a7f3d0;
        }

        .rifto-modal--rejected {
          border-color: var(--danger-border);
          animation: rifto-banner-shake 0.5s ease-in-out;
        }

        .rifto-modal--error {
          border-color: #f59e0b;
        }

        .rifto-modal__header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding-bottom: 12px;
          border-bottom: 1px solid var(--border-light);
        }

        .rifto-modal__icon {
          width: 44px;
          height: 44px;
          border-radius: var(--radius-sm);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 1.3rem;
          flex-shrink: 0;
        }

        .rifto-modal--approved .rifto-modal__icon {
          background-color: var(--accent-primary-soft);
          color: var(--accent-primary-hover);
        }

        .rifto-modal--rejected .rifto-modal__icon {
          background-color: var(--danger-bg);
          color: var(--danger-text);
        }

        .rifto-modal--error .rifto-modal__icon {
          background-color: #fef3c7;
          color: #92400e;
        }

        .rifto-modal__kicker {
          display: block;
          font-size: 0.72rem;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          color: var(--text-secondary);
          margin-bottom: 2px;
        }

        .rifto-modal__title {
          margin: 0;
          font-size: 1.25rem;
          font-weight: 800;
          color: var(--text-primary);
        }

        .rifto-modal__close {
          width: 34px;
          height: 34px;
          border: 1px solid var(--border-light);
          border-radius: var(--radius-sm);
          background-color: var(--bg-subtle);
          color: var(--text-secondary);
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 1rem;
        }

        .rifto-modal__close:hover {
          border-color: var(--accent-primary);
          color: var(--accent-primary-hover);
        }

        .rifto-modal__body {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .rifto-modal-detail {
          display: flex;
          align-items: baseline;
          gap: 10px;
          padding: 10px 12px;
          border-radius: var(--radius-sm);
          background-color: var(--bg-subtle);
          font-size: 0.9rem;
        }

        .rifto-modal-detail__label {
          color: var(--text-secondary);
          font-weight: 700;
          white-space: nowrap;
        }

        .rifto-modal-detail__value {
          color: var(--text-primary);
          overflow-wrap: anywhere;
        }

        .rifto-modal-detail--total {
          background-color: var(--accent-primary-soft);
          color: #065f46;
          font-weight: 800;
          border: 1px solid #a7f3d0;
        }

        .rifto-modal-detail--rejected,
        .rifto-modal-detail--error {
          background-color: var(--danger-bg);
          color: var(--danger-text);
          border: 1px solid var(--danger-border);
        }

        .rifto-modal-detail--rejected .rifto-modal-detail__label,
        .rifto-modal-detail--error .rifto-modal-detail__label {
          color: var(--danger-text);
        }

        .rifto-modal__note {
          margin: 0;
          font-size: 0.84rem;
          color: var(--text-secondary);
        }

        .rifto-modal__actions {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 10px;
          padding-top: 10px;
          border-top: 1px solid var(--border-light);
        }

        .rifto-modal__actions .rifto-modal__close-btn {
          margin-left: auto;
        }

        .rifto-copy-btn,
        .rifto-receipt-link,
        .rifto-retry-btn {
          height: 36px;
          padding: 0 14px;
          font-size: 0.84rem;
        }

        .rifto-status--approved {
          color: var(--accent-primary-hover);
          font-weight: 800;
        }

        @keyframes rifto-loading-fade {
          from {
            opacity: 0;
            transform: translateY(8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes rifto-loader-spin {
          to {
            transform: rotate(360deg);
          }
        }

        @keyframes rifto-modal-fade {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        @keyframes rifto-modal-slide {
          from {
            opacity: 0;
            transform: translateY(16px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes rifto-banner-shake {
          0%, 100% {
            transform: translateX(0);
          }
          20%, 60% {
            transform: translateX(-6px);
          }
          40%, 80% {
            transform: translateX(6px);
          }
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
