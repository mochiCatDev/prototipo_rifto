import { Link } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faTicket,
  faSpellCheck,
  faEnvelope,
} from "@fortawesome/free-solid-svg-icons";

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="rifto-footer">
      <div className="container rifto-footer__grid">
        <div className="rifto-footer__brand">
          <div className="rifto-brand">
            <span className="rifto-brand__mark">
              <FontAwesomeIcon icon={faTicket} />
            </span>
            <span className="rifto-brand__text">
              RIFTO<span className="rifto-brand__dot">.</span>
            </span>
          </div>
          <p className="rifto-footer__copy">
            Plataforma de sorteos y asignación transparente de boletos con
            emisión inmediata de comprobante.
          </p>
        </div>

        <div className="rifto-footer__col">
          <h4 className="rifto-footer__title">Navegación</h4>
          <ul className="rifto-footer__list">
            <li>
              <Link to="/">Sorteo activo</Link>
            </li>
            <li>
              <Link to="/comprobante">Consultar comprobante</Link>
            </li>
            <li>
              <Link to="/admin">Panel administrativo</Link>
            </li>
          </ul>
        </div>

        <div className="rifto-footer__col">
          <h4 className="rifto-footer__title">Respaldo y contacto</h4>
          <ul className="rifto-footer__list">
            <li>
              <FontAwesomeIcon icon={faSpellCheck} />
              <span>Registro verificado por código de orden</span>
            </li>
            <li>
              <FontAwesomeIcon icon={faEnvelope} />
              <span>soporte@rifto.com</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="container rifto-footer__bottom">
        <span>© {year} Rifto. Todos los derechos reservados.</span>
      </div>

      <style>{`
        .rifto-footer {
          background-color: var(--bg-dark);
          color: var(--text-inverse);
          margin-top: 48px;
          padding-top: 40px;
          border-top: 1px solid var(--border-dark);
        }

        .rifto-footer__grid {
          display: grid;
          grid-template-columns: 1.5fr 1fr 1fr;
          gap: 28px;
          padding-bottom: 32px;
        }

        .rifto-footer__copy {
          margin: 12px 0 0;
          color: var(--text-inverse-muted);
          font-size: 0.9rem;
          max-width: 360px;
        }

        .rifto-footer__title {
          margin: 0 0 12px;
          font-size: 0.92rem;
          font-weight: 700;
          color: var(--accent-mint);
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }

        .rifto-footer__list {
          list-style: none;
          margin: 0;
          padding: 0;
          display: flex;
          flex-direction: column;
          gap: 10px;
          font-size: 0.9rem;
          color: var(--text-inverse-muted);
        }

        .rifto-footer__list li {
          display: inline-flex;
          align-items: center;
          gap: 8px;
        }

        .rifto-footer__list a:hover {
          color: var(--text-inverse);
        }

        .rifto-footer__bottom {
          border-top: 1px solid var(--border-dark);
          padding: 18px 0;
          font-size: 0.84rem;
          color: var(--text-inverse-muted);
          text-align: center;
        }

        @media (max-width: 768px) {
          .rifto-footer__grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </footer>
  );
}
