import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faLock, faCircleXmark } from "@fortawesome/free-solid-svg-icons";
import { ApiError } from "../services/api";
import { useAuth } from "../context/AuthContext";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const state = location.state as { from?: string } | null;
  const destination = state?.from || "/admin";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      await login(email.trim(), password);
      navigate(destination, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Credenciales inválidas o servicio no disponible.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="container container--narrow section-block">
      <div className="card rifto-login-card">
        <div className="rifto-login-card__head">
          <span className="rifto-login-card__icon">
            <FontAwesomeIcon icon={faLock} />
          </span>
          <h1 className="rifto-login-card__title">Acceso administrativo</h1>
          <p className="rifto-login-card__subtitle">
            Ingresa con tu cuenta de administración para gestionar el sorteo.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="rifto-login-card__form">
          <div className="form-field">
            <label htmlFor="admin_email" className="form-label">
              Correo electrónico
            </label>
            <input
              id="admin_email"
              type="email"
              className="form-input"
              placeholder="admin@rifto.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="admin_password" className="form-label">
              Contraseña
            </label>
            <input
              id="admin_password"
              type="password"
              className="form-input"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {errorMessage && (
            <div className="alert alert--error" role="alert">
              <FontAwesomeIcon icon={faCircleXmark} />
              <span>{errorMessage}</span>
            </div>
          )}

          <button
            type="submit"
            className="btn btn--primary rifto-login-card__btn"
            disabled={isSubmitting}
          >
            {isSubmitting ? "Ingresando..." : "Iniciar sesión"}
          </button>
        </form>
      </div>

      <style>{`
        .rifto-login-card {
          max-width: 460px;
          margin: 16px auto;
        }

        .rifto-login-card__head {
          text-align: center;
          margin-bottom: 22px;
        }

        .rifto-login-card__icon {
          width: 48px;
          height: 48px;
          border-radius: var(--radius-md);
          background-color: var(--accent-primary-soft);
          color: var(--accent-primary-hover);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 1.2rem;
          margin: 0 auto 12px;
        }

        .rifto-login-card__title {
          margin: 0;
          font-size: 1.45rem;
          font-weight: 800;
        }

        .rifto-login-card__subtitle {
          margin: 6px 0 0;
          font-size: 0.9rem;
          color: var(--text-secondary);
        }

        .rifto-login-card__form {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .rifto-login-card__btn {
          width: 100%;
          margin-top: 4px;
        }
      `}</style>
    </div>
  );
}
