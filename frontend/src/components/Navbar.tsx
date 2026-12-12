import { NavLink, Link, useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faTicket,
  faReceipt,
  faRightFromBracket,
} from "@fortawesome/free-solid-svg-icons";
import { useAuth } from "../context/AuthContext";

export function Navbar({ onBuyNow }: { onBuyNow: () => void }) {
  const { isAuthenticated, isAdmin, user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <header className="rifto-navbar">
      <div className="container rifto-navbar__inner">
        <div>
          <Link to="/" className="rifto-brand">
            <span className="rifto-brand__mark">
              <FontAwesomeIcon icon={faTicket} />
            </span>
            <span className="rifto-brand__text">
              RIFTO<span className="rifto-brand__dot">.</span>
            </span>
          </Link>
        </div>
        <div>
          <nav className="rifto-nav" aria-label="Navegación principal">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `rifto-nav__link ${isActive ? "rifto-nav__link--active" : ""}`
              }
            >
              <FontAwesomeIcon icon={faTicket} />
              <span>Sorteo</span>
            </NavLink>

            <NavLink
              to="/comprobante"
              className={({ isActive }) =>
                `rifto-nav__link ${isActive ? "rifto-nav__link--active" : ""}`
              }
            >
              <FontAwesomeIcon icon={faReceipt} />
              <span>Comprobante</span>
            </NavLink>
          </nav>
        </div>

        {isAuthenticated && (
          <div className="rifto-navbar__actions">
            <>
              {user?.email && (
                <span className="rifto-navbar__user">{user.email}</span>
              )}
              {!isAdmin && (
                <button
                  type="button"
                  className="btn btn--primary rifto-navbar__btn"
                  onClick={onBuyNow}
                  aria-label="Compra de boletos">
                  <FontAwesomeIcon icon={faTicket} />
                  <span>Compra Ya!</span>
                </button>
              )}
              <button
                type="button"
                className="btn btn--ghost rifto-navbar__btn"
                onClick={handleLogout}
              >
                <FontAwesomeIcon icon={faRightFromBracket} />
                <span>Salir</span>
              </button>
            </>
          </div>
        )}
      </div>

      <style>{`
        .rifto-navbar {
          position: sticky;
          top: 0;
          z-index: 30;
          background-color: var(--bg-dark);
          color: var(--text-inverse);
          border-bottom: 1px solid var(--border-dark);
        }

        .rifto-navbar__inner {
          min-height: 68px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          flex-wrap: wrap;
          padding-top: 8px;
          padding-bottom: 8px;
        }

        .rifto-brand {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          font-weight: 800;
          font-size: 1.25rem;
          letter-spacing: 0.04em;
          flex-shrink: 0;
        }

        .rifto-brand__mark {
          width: 36px;
          height: 36px;
          border-radius: var(--radius-sm);
          background-color: var(--accent-mint-soft);
          color: var(--accent-mint);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 1rem;
        }

        .rifto-brand__dot {
          color: var(--accent-mint);
        }

        .rifto-nav {
          display: flex;
          align-items: center;
          gap: 6px;
          flex: 1;
        }

        .rifto-nav__link {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 8px 14px;
          border-radius: var(--radius-sm);
          font-size: 0.92rem;
          font-weight: 600;
          color: var(--text-inverse-muted);
          transition: background-color 0.15s ease, color 0.15s ease;
        }

        .rifto-nav__link:hover {
          color: var(--text-inverse);
          background-color: rgba(255, 255, 255, 0.06);
        }

        .rifto-nav__link--active {
          color: var(--accent-mint);
          background-color: var(--accent-mint-soft);
        }

        .rifto-navbar__actions {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .rifto-navbar__user {
          font-size: 0.84rem;
          color: var(--text-inverse-muted);
        }

        .rifto-navbar__btn {
          height: 38px;
          padding: 0 14px;
          font-size: 0.88rem;
          border-color: var(--border-dark);
          color: var(--text-inverse);
        }
      `}</style>
    </header>
  );
}
