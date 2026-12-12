import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faChartLine,
  faTicket,
  faListCheck,
  faCircleXmark,
  faCircleCheck,
  faPlusCircle,
  faImage,
  faPenToSquare,
  faArrowLeft,
  faRightFromBracket,
  faTrashCan,
  faUsers,
  faUser,
} from "@fortawesome/free-solid-svg-icons";
import { ApiError, riftoApi } from "../services/api";
import type {
  AdminDashboardStats,
  Raffle,
} from "../types/rifto";
import { useAuth } from "../context/AuthContext";

const AdminTicketsSection = lazy(() =>
  import("../components/AdminTicketsSection").then((module) => ({
    default: module.AdminTicketsSection,
  })),
);
const AdminParticipantsSection = lazy(() =>
  import("../components/AdminParticipantsSection").then((module) => ({
    default: module.AdminParticipantsSection,
  })),
);
const AdminUsersSection = lazy(() =>
  import("../components/AdminUsersSection").then((module) => ({
    default: module.AdminUsersSection,
  })),
);
const AdminOrdersSection = lazy(() =>
  import("../components/AdminOrdersSection").then((module) => ({
    default: module.AdminOrdersSection,
  })),
);

const DEFAULT_IMAGE = "/rifa-default.svg";

type AdminSection =
  | "overview"
  | "create"
  | "edit"
  | "orders"
  | "tickets"
  | "participants"
  | "users";

const ADMIN_SECTIONS = [
  { id: "overview", label: "Panel general", icon: faChartLine },
  { id: "create", label: "Crear rifa", icon: faPlusCircle },
  { id: "edit", label: "Editar rifa", icon: faPenToSquare },
  { id: "orders", label: "Registro de compras", icon: faListCheck },
  { id: "tickets", label: "Boletos", icon: faTicket },
  { id: "participants", label: "Participantes", icon: faUsers },
  { id: "users", label: "Usuarios y acceso", icon: faUser },
] as const;

const RAFFLE_STATUS_LABELS = {
  active: "Activa",
  draft: "Borrador",
  closed: "Cerrada",
} as const;

function normalizeAdminOrders(ordersData: unknown): Record<string, unknown>[] {
  const list = Array.isArray(ordersData)
    ? ordersData
    : ordersData &&
        typeof ordersData === "object" &&
        Array.isArray((ordersData as Record<string, unknown>).orders)
      ? ((ordersData as Record<string, unknown>).orders as unknown[])
      : [];

  return list.filter((item): item is Record<string, unknown> =>
    Boolean(item && typeof item === "object"),
  );
}

interface PrizeFormState {
  title: string;
  description: string;
  image_url: string;
}

function createEmptyPrizes(): PrizeFormState[] {
  return [0, 1, 2].map(() => ({
    title: "",
    description: "",
    image_url: "",
  }));
}

function isSupportedImageSource(value: string): boolean {
  const clean = value.trim().toLowerCase();
  if (!clean) return false;
  if (clean.startsWith("file://")) return false;
  return (
    clean.startsWith("http://") ||
    clean.startsWith("https://") ||
    clean.startsWith("data:image/")
  );
}

function resolvePreviewImage(value: string): string {
  return isSupportedImageSource(value) ? value.trim() : DEFAULT_IMAGE;
}

function readImageFile(
  file: File,
  onDone: (dataUrl: string) => void,
): void {
  const reader = new FileReader();
  reader.onload = () => {
    if (typeof reader.result === "string") {
      onDone(reader.result);
    }
  };
  reader.readAsDataURL(file);
}

function ImagePreview({
  src,
  alt,
}: {
  src: string;
  alt: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const showDefault = failed || !isSupportedImageSource(src);
  const resolvedSrc = failed ? DEFAULT_IMAGE : resolvePreviewImage(src);

  return (
    <div className="rifto-image-preview">
      <img
        src={resolvedSrc}
        alt={alt}
        onError={() => setFailed(true)}
      />
      <p className="rifto-image-preview__note">
        {showDefault
          ? "Imagen ejemplar por defecto"
          : "Vista previa de la imagen seleccionada"}
      </p>
    </div>
  );
}

export function AdminPage() {
  const { token, isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();

  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [orders, setOrders] = useState<Record<string, unknown>[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [activeSection, setActiveSection] =
    useState<AdminSection>("overview");
  const mode: "create" | "edit" =
    activeSection === "edit" ? "edit" : "create";
  const [raffles, setRaffles] = useState<Raffle[]>([]);
  const [selectedRaffleId, setSelectedRaffleId] = useState<number | "">("");
  const [isLoadingRaffles, setIsLoadingRaffles] = useState(false);

  // Estado del formulario de rifa (crear y editar)
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [description, setDescription] = useState("");
  const [ticketPrice, setTicketPrice] = useState("5.00");
  const [totalTickets, setTotalTickets] = useState("100");
  const [drawsAt, setDrawsAt] = useState("");
  const [raffleStatus, setRaffleStatus] = useState<
    "active" | "draft" | "closed"
  >("draft");
  const [bannerUrl, setBannerUrl] = useState("");
  const [additionalPrizes, setAdditionalPrizes] =
    useState<PrizeFormState[]>(createEmptyPrizes());
  const [isSubmittingRaffle, setIsSubmittingRaffle] = useState(false);
  const [raffleFeedback, setRaffleFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [managementFeedback, setManagementFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [rafflePendingDelete, setRafflePendingDelete] =
    useState<Raffle | null>(null);
  const [isDeletingRaffle, setIsDeletingRaffle] = useState(false);
  const [isUpdatingRaffleId, setIsUpdatingRaffleId] = useState<number | null>(
    null,
  );

  useEffect(() => {
    if (!token) return;

    let active = true;
    setIsLoading(true);
    setErrorMessage(null);

    Promise.all([
      riftoApi.getAdminDashboard(token),
      riftoApi.getAdminOrders(token),
    ])
      .then(([dashData, ordersData]) => {
        if (!active) return;
        setStats(dashData);

        setOrders(normalizeAdminOrders(ordersData));
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError) {
          setErrorMessage(err.message);
        } else {
          setErrorMessage(
            "No fue posible cargar la información administrativa.",
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const refreshAdminOverview = useCallback(async () => {
    if (!token) return;

    try {
      const [dashData, ordersData] = await Promise.all([
        riftoApi.getAdminDashboard(token),
        riftoApi.getAdminOrders(token),
      ]);
      setStats(dashData);
      setOrders(normalizeAdminOrders(ordersData));
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("No fue posible actualizar la información administrativa.");
      }
    }
  }, [token]);

  const loadAdminRaffles = useCallback(async () => {
    if (!token) return;
    setIsLoadingRaffles(true);
    try {
      const list = await riftoApi.getAdminRaffles(token);
      setRaffles(list);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("No fue posible cargar las rifas existentes.");
      }
    } finally {
      setIsLoadingRaffles(false);
    }
  }, [token]);

  useEffect(() => {
    void loadAdminRaffles();
  }, [loadAdminRaffles]);

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: "/admin" }} replace />;
  }

  const handleAdminLogout = () => {
    logout();
    navigate("/");
  };

  const resetForm = () => {
    setTitle("");
    setSubtitle("");
    setDescription("");
    setTicketPrice("5.00");
    setTotalTickets("100");
    setDrawsAt("");
    setRaffleStatus("draft");
    setBannerUrl("");
    setAdditionalPrizes(createEmptyPrizes());
  };

  const handleSectionChange = (section: AdminSection) => {
    if (section === activeSection) return;

    if (section === "create" || section === "edit") {
      resetForm();
      setSelectedRaffleId("");
      setRaffleFeedback(null);
    }

    setActiveSection(section);
  };

  const handleBannerFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    readImageFile(file, setBannerUrl);
  };

  const handlePrizeImageChange = (
    index: number,
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    readImageFile(file, (dataUrl) => {
      setAdditionalPrizes((prev) =>
        prev.map((prize, i) =>
          i === index ? { ...prize, image_url: dataUrl } : prize,
        ),
      );
    });
  };

  const updatePrizeField = (
    index: number,
    field: keyof PrizeFormState,
    value: string,
  ) => {
    setAdditionalPrizes((prev) =>
      prev.map((prize, i) =>
        i === index ? { ...prize, [field]: value } : prize,
      ),
    );
  };

  const populateFormFromRaffle = (raffle: Raffle) => {
    setTitle(raffle.title || "");
    setSubtitle(raffle.subtitle || "");
    setDescription(raffle.description || "");
    setTicketPrice(String(raffle.ticket_price ?? ""));
    setTotalTickets(String(raffle.total_tickets || 0));
    setDrawsAt(raffle.draws_at ? String(raffle.draws_at).slice(0, 10) : "");
    setRaffleStatus(
      raffle.status === "closed"
        ? "closed"
        : raffle.status === "draft"
          ? "draft"
          : "active",
    );
    setBannerUrl(raffle.banner_url || "");

    const source = raffle.prizes ?? [];
    setAdditionalPrizes(
      [0, 1, 2].map((index) => {
        const prize = source[index];
        return {
          title: prize?.title || "",
          description: prize?.description || "",
          image_url: prize?.image_url || "",
        };
      }),
    );
  };

  const handleSelectRaffleToEdit = (value: string) => {
    if (!value) {
      setSelectedRaffleId("");
      resetForm();
      return;
    }

    const raffleId = Number(value);
    const raffle = raffles.find((item) => item.id === raffleId);
    setSelectedRaffleId(raffleId);
    if (raffle) {
      populateFormFromRaffle(raffle);
    }
  };

  const handleEditRaffleFromManagement = (raffle: Raffle) => {
    setSelectedRaffleId(raffle.id);
    populateFormFromRaffle(raffle);
    setRaffleFeedback(null);
    setManagementFeedback(null);
    setActiveSection("edit");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleChangeRaffleStatus = async (
    raffle: Raffle,
    status: "active" | "draft" | "closed",
  ) => {
    if (!token || raffle.status === status) return;

    setIsUpdatingRaffleId(raffle.id);
    try {
      const updated = await riftoApi.updateRaffle(
        raffle.id,
        { status },
        token,
      );
      setRaffles((current) =>
        current.map((item) =>
          item.id === raffle.id
            ? {
                ...item,
                ...updated,
                order_count: item.order_count,
                prizes: updated.prizes?.length ? updated.prizes : item.prizes,
              }
            : item,
        ),
      );
      setManagementFeedback({
        type: "success",
        text: `El estado de la rifa "${updated.title}" cambió a ${RAFFLE_STATUS_LABELS[status].toLowerCase()}.`,
      });
      await Promise.all([loadAdminRaffles(), refreshAdminOverview()]);
    } catch (err) {
      setManagementFeedback({
        type: "error",
        text:
          err instanceof ApiError
            ? err.message
            : "No fue posible cambiar el estado de la rifa.",
      });
    } finally {
      setIsUpdatingRaffleId(null);
    }
  };

  const handleRequestDeleteRaffle = (raffle: Raffle) => {
    setManagementFeedback(null);
    setRafflePendingDelete(raffle);
  };

  const handleCancelDeleteRaffle = () => {
    if (isDeletingRaffle) return;
    setRafflePendingDelete(null);
    setManagementFeedback(null);
  };

  const handleConfirmDeleteRaffle = async () => {
    if (!token || !rafflePendingDelete) return;

    setIsDeletingRaffle(true);
    try {
      const result = await riftoApi.deleteAdminRaffle(
        rafflePendingDelete.id,
        token,
      );
      const deletedRaffleId = rafflePendingDelete.id;

      setRaffles((current) =>
        current.filter((raffle) => raffle.id !== deletedRaffleId),
      );
      if (selectedRaffleId === deletedRaffleId) {
        setSelectedRaffleId("");
        resetForm();
      }

      setRafflePendingDelete(null);
      setManagementFeedback({
        type: "success",
        text: `${result.message} Se eliminaron ${result.deleted.tickets} boleto(s), ${result.deleted.prizes} premio(s) y ${result.deleted.orders} orden(es).`,
      });

      await Promise.all([loadAdminRaffles(), refreshAdminOverview()]);
    } catch (err) {
      setManagementFeedback({
        type: "error",
        text:
          err instanceof ApiError
            ? err.message
            : "No fue posible eliminar la rifa.",
      });
    } finally {
      setIsDeletingRaffle(false);
    }
  };

  const handleSubmitRaffle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    setRaffleFeedback(null);

    const parsedPrice = Number(ticketPrice);
    const parsedTotal = Number(totalTickets);

    if (!title.trim()) {
      setRaffleFeedback({
        type: "error",
        text: "Ingresa el nombre de la rifa.",
      });
      return;
    }

    if (Number.isNaN(parsedPrice) || parsedPrice <= 0) {
      setRaffleFeedback({
        type: "error",
        text: "El precio por boleto debe ser mayor que cero.",
      });
      return;
    }

    if (!Number.isInteger(parsedTotal) || parsedTotal <= 0) {
      setRaffleFeedback({
        type: "error",
        text: "La cantidad de boletos debe ser un número entero mayor que cero.",
      });
      return;
    }

    if (mode === "edit" && !selectedRaffleId) {
      setRaffleFeedback({
        type: "error",
        text: "Selecciona la rifa que deseas editar.",
      });
      return;
    }

    const prizes = additionalPrizes
      .map((prize) => ({
        title: prize.title.trim(),
        description: prize.description.trim() || undefined,
        image_url: isSupportedImageSource(prize.image_url)
          ? prize.image_url.trim()
          : undefined,
      }))
      .filter((prize) => prize.title.length > 0);

    const payload = {
      title: title.trim(),
      subtitle: subtitle.trim() || undefined,
      description: description.trim() || undefined,
      ticket_price: parsedPrice,
      total_tickets: parsedTotal,
      banner_url: isSupportedImageSource(bannerUrl)
        ? bannerUrl.trim()
        : undefined,
      draws_at: drawsAt || undefined,
      status: raffleStatus,
      prizes,
    };

    setIsSubmittingRaffle(true);
    try {
      if (mode === "create") {
        const created = await riftoApi.createRaffle(payload, token);
        setRaffleFeedback({
          type: "success",
          text: `Rifa "${created.title}" creada con ${created.total_tickets} boletos${created.status === "active" ? " y publicada como rifa activa" : ""}.`,
        });
        resetForm();
      } else {
        const updated = await riftoApi.updateRaffle(
          Number(selectedRaffleId),
          payload,
          token,
        );
        setRaffleFeedback({
          type: "success",
          text:
            updated.status === "closed"
              ? `Rifa "${updated.title}" cerrada correctamente.`
              : updated.status === "active"
                ? `Rifa "${updated.title}" actualizada y publicada como rifa activa.`
                : `Rifa "${updated.title}" actualizada correctamente.`,
        });
      }

      await loadAdminRaffles();
    } catch (err) {
      if (err instanceof ApiError) {
        setRaffleFeedback({ type: "error", text: err.message });
      } else {
        setRaffleFeedback({
          type: "error",
          text:
            mode === "create"
              ? "No fue posible crear la rifa."
              : "No fue posible actualizar la rifa.",
        });
      }
    } finally {
      setIsSubmittingRaffle(false);
    }
  };

  const activeRaffle = raffles.find((raffle) => raffle.status === "active");
  const hasActiveRaffle = Boolean(activeRaffle);
  const isSelectedRaffleActive =
    mode === "edit" && Number(selectedRaffleId) === activeRaffle?.id;

  const statEntries = Object.entries(stats ?? {})
    .flatMap(([group, value]) => {
      if (value && typeof value === "object") {
        return Object.entries(value).map(
          ([key, nestedValue]) =>
            [`${group} ${key}`, nestedValue] as [string, unknown],
        );
      }
      return [[group, value] as [string, unknown]];
    })
    .filter(([, value]) => typeof value === "number" || typeof value === "string");

  return (
    <div className="rifto-admin-layout">
      <aside
        className="rifto-admin-sidebar"
        aria-label="Navegación del panel administrativo"
      >
        <Link to="/" className="rifto-admin-sidebar__brand">
          <span className="rifto-admin-sidebar__brand-mark">
            <FontAwesomeIcon icon={faTicket} />
          </span>
          <span className="rifto-admin-sidebar__brand-text">
            <strong>RIFTO.</strong>
            <span>Administración</span>
          </span>
        </Link>

        <p className="rifto-admin-sidebar__label">Secciones</p>

        <div className="rifto-admin-sidebar__menu">
          {ADMIN_SECTIONS.map((section) => (
            <button
              key={section.id}
              type="button"
              className={`rifto-admin-sidebar__item ${
                activeSection === section.id
                  ? "rifto-admin-sidebar__item--active"
                  : ""
              }`}
              onClick={() => handleSectionChange(section.id)}
              aria-current={
                activeSection === section.id ? "page" : undefined
              }
            >
              <FontAwesomeIcon icon={section.icon} />
              <span>{section.label}</span>
            </button>
          ))}
        </div>

        <div className="rifto-admin-sidebar__footer">
          <Link to="/" className="rifto-admin-sidebar__store-link">
            <FontAwesomeIcon icon={faArrowLeft} />
            <span>Ver tienda</span>
          </Link>

          {user?.email && (
            <span className="rifto-admin-sidebar__user">{user.email}</span>
          )}

          <button
            type="button"
            className="rifto-admin-sidebar__logout"
            onClick={handleAdminLogout}
          >
            <FontAwesomeIcon icon={faRightFromBracket} />
            <span>Salir</span>
          </button>
        </div>
      </aside>

      <div className="rifto-admin-content">
        {(activeSection === "create" || activeSection === "edit") && (
          <div className="card rifto-admin-create">
            <div className="rifto-admin__head">
              <span className="rifto-admin__icon">
                <FontAwesomeIcon
                  icon={mode === "create" ? faPlusCircle : faPenToSquare}
                />
              </span>
              <div>
                <h1 className="rifto-admin__title">
                  {mode === "create" ? "Crear nueva rifa" : "Editar rifa"}
                </h1>
                <p className="rifto-admin__subtitle">
                  {mode === "create"
                    ? "Configura el evento, los boletos y los 3 premios adicionales."
                    : "Selecciona una rifa, actualiza sus datos y sus 3 premios adicionales."}
                </p>
              </div>
            </div>

        {mode === "edit" && (
          <div className="form-field rifto-admin-raffle-select">
            <label htmlFor="edit_raffle_id" className="form-label">
              Rifa a editar
            </label>
            <select
              id="edit_raffle_id"
              className="form-select"
              value={selectedRaffleId}
              onChange={(e) => handleSelectRaffleToEdit(e.target.value)}
              disabled={isLoadingRaffles || isSubmittingRaffle}
            >
              <option value="">
                {isLoadingRaffles ? "Cargando rifas..." : "Selecciona una rifa"}
              </option>
              {raffles.map((raffle) => (
                <option key={raffle.id} value={raffle.id}>
                  #{raffle.id} · {raffle.title} · {raffle.status}
                </option>
              ))}
            </select>
          </div>
        )}

        <form onSubmit={handleSubmitRaffle} className="form-grid">
          <div className="form-field">
            <label htmlFor="raffle_title" className="form-label">
              Nombre de la rifa
            </label>
            <input
              id="raffle_title"
              type="text"
              className="form-input"
              placeholder="Ej. Gran Rifa Aniversario"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={isSubmittingRaffle}
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="raffle_subtitle" className="form-label">
              Subtítulo o lema
            </label>
            <input
              id="raffle_subtitle"
              type="text"
              className="form-input"
              placeholder="Ej. Participa por premios increíbles"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              disabled={isSubmittingRaffle}
            />
          </div>

          <div className="form-field form-field--full">
            <label htmlFor="raffle_description" className="form-label">
              Descripción de la rifa
            </label>
            <textarea
              id="raffle_description"
              className="form-textarea"
              rows={3}
              placeholder="Describe los detalles del sorteo, condiciones y premios..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isSubmittingRaffle}
            />
          </div>

          <div className="form-field">
            <label htmlFor="raffle_price" className="form-label">
              Precio por boleto
            </label>
            <input
              id="raffle_price"
              type="number"
              step="0.01"
              min="0.01"
              className="form-input"
              value={ticketPrice}
              onChange={(e) => setTicketPrice(e.target.value)}
              disabled={isSubmittingRaffle}
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="raffle_total_tickets" className="form-label">
              Cantidad total de boletos
            </label>
            <input
              id="raffle_total_tickets"
              type="number"
              min="1"
              max="99999"
              step="1"
              className="form-input"
              value={totalTickets}
              onChange={(e) => setTotalTickets(e.target.value)}
              disabled={isSubmittingRaffle}
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="raffle_draws_at" className="form-label">
              Fecha del sorteo
            </label>
            <input
              id="raffle_draws_at"
              type="date"
              className="form-input"
              value={drawsAt}
              onChange={(e) => setDrawsAt(e.target.value)}
              disabled={isSubmittingRaffle}
            />
          </div>

          <div className="form-field">
            <label htmlFor="raffle_status" className="form-label">
              Estado
            </label>
            <select
              id="raffle_status"
              className="form-select"
              value={raffleStatus}
              onChange={(e) =>
                setRaffleStatus(
                  e.target.value as "active" | "draft" | "closed",
                )
              }
              disabled={isSubmittingRaffle}
            >
              <option value="active">
                Activa{hasActiveRaffle && !isSelectedRaffleActive
                  ? " (ya hay una activa)"
                  : ""}
              </option>
              <option value="draft">Borrador</option>
              <option value="closed">Cerrada</option>
            </select>
            {hasActiveRaffle && !isSelectedRaffleActive && (
              <p className="rifto-admin__field-hint">
                Para activar esta rifa, primero cambia la rifa activa
                “{activeRaffle?.title}” a Borrador o Cerrada.
              </p>
            )}
          </div>

          <div className="form-field form-field--full">
            <label htmlFor="raffle_banner_url" className="form-label">
              Imagen de la rifa (URL o archivo)
            </label>
            <div className="rifto-image-inputs">
              <input
                id="raffle_banner_url"
                type="text"
                className="form-input rifto-image-url-input"
                placeholder="https://... o selecciona una imagen"
                value={bannerUrl}
                onChange={(e) => setBannerUrl(e.target.value)}
                disabled={isSubmittingRaffle}
              />
              <label className="btn btn--secondary rifto-upload-btn">
                <FontAwesomeIcon icon={faImage} />
                <span>Subir imagen</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleBannerFileChange}
                  disabled={isSubmittingRaffle}
                  hidden
                />
              </label>
            </div>

            <ImagePreview
              src={bannerUrl}
              alt="Vista previa de la rifa"
            />
          </div>

          <div className="form-field form-field--full rifto-prizes-form">
            <h2 className="rifto-prizes-form__title">Premios adicionales</h2>
            <p className="rifto-prizes-form__subtitle">
              Define hasta 3 premios adicionales con nombre, descripción e
              imagen. Si no agregas imagen se usará la imagen ejemplar por
              defecto.
            </p>

            <div className="rifto-prizes-form__list">
              {additionalPrizes.map((prize, index) => {
                return (
                  <div key={index} className="rifto-prize-form">
                    <h3 className="rifto-prize-form__title">
                      Premio {index + 1}
                    </h3>
                    <div className="form-grid">
                      <div className="form-field">
                        <label
                          htmlFor={`prize_title_${index}`}
                          className="form-label"
                        >
                          Nombre del premio {index + 1}
                        </label>
                        <input
                          id={`prize_title_${index}`}
                          type="text"
                          className="form-input"
                          placeholder={`Ej. Premio adicional ${index + 1}`}
                          value={prize.title}
                          onChange={(e) =>
                            updatePrizeField(index, "title", e.target.value)
                          }
                          disabled={isSubmittingRaffle}
                        />
                      </div>

                      <div className="form-field">
                        <label
                          htmlFor={`prize_description_${index}`}
                          className="form-label"
                        >
                          Descripción del premio {index + 1}
                        </label>
                        <textarea
                          id={`prize_description_${index}`}
                          className="form-textarea"
                          rows={2}
                          placeholder="Describe el premio adicional..."
                          value={prize.description}
                          onChange={(e) =>
                            updatePrizeField(
                              index,
                              "description",
                              e.target.value,
                            )
                          }
                          disabled={isSubmittingRaffle}
                        />
                      </div>

                      <div className="form-field form-field--full">
                        <label
                          htmlFor={`prize_image_${index}`}
                          className="form-label"
                        >
                          Imagen del premio {index + 1} (URL o archivo)
                        </label>
                        <div className="rifto-image-inputs">
                          <input
                            id={`prize_image_${index}`}
                            type="text"
                            className="form-input rifto-image-url-input"
                            placeholder="https://... o selecciona una imagen"
                            value={prize.image_url}
                            onChange={(e) =>
                              updatePrizeField(
                                index,
                                "image_url",
                                e.target.value,
                              )
                            }
                            disabled={isSubmittingRaffle}
                          />
                          <label className="btn btn--secondary rifto-upload-btn">
                            <FontAwesomeIcon icon={faImage} />
                            <span>Subir imagen</span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => handlePrizeImageChange(index, e)}
                              disabled={isSubmittingRaffle}
                              hidden
                            />
                          </label>
                        </div>

                        <ImagePreview
                          src={prize.image_url}
                          alt={`Vista previa del premio ${index + 1}`}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {raffleFeedback && (
            <div
              className={`alert form-field--full ${
                raffleFeedback.type === "success"
                  ? "alert--success"
                  : "alert--error"
              }`}
              role="status"
            >
              <FontAwesomeIcon
                icon={
                  raffleFeedback.type === "success"
                    ? faCircleCheck
                    : faCircleXmark
                }
              />
              <span>{raffleFeedback.text}</span>
            </div>
          )}

          <div className="form-field--full">
            <button
              type="submit"
              className="btn btn--primary"
              disabled={isSubmittingRaffle}
            >
              <FontAwesomeIcon
                icon={mode === "create" ? faPlusCircle : faPenToSquare}
              />
              <span>
                {isSubmittingRaffle
                  ? "Guardando rifa..."
                  : mode === "create"
                    ? "Publicar rifa"
                    : "Guardar cambios"}
              </span>
            </button>
          </div>
            </form>
          </div>
        )}

        {activeSection === "overview" && (
          <>
            <div className="card rifto-admin-metrics">
              <div className="rifto-admin__head">
                <span className="rifto-admin__icon">
                  <FontAwesomeIcon icon={faChartLine} />
                </span>
                <div>
                  <h2 className="rifto-admin__title">Panel de control</h2>
                  <p className="rifto-admin__subtitle">
                    Resumen operativo de boletos, recaudación y órdenes
                    registradas.
                  </p>
                </div>
              </div>

              {errorMessage && (
                <div
                  className="alert alert--error rifto-admin__alert"
                  role="alert"
                >
                  <FontAwesomeIcon icon={faCircleXmark} />
                  <span>{errorMessage}</span>
                </div>
              )}

              {isLoading ? (
                <p className="rifto-admin__muted">Cargando métricas...</p>
              ) : statEntries.length > 0 ? (
                <div className="rifto-stats-grid">
                  {statEntries.map(([key, value]) => (
                    <div key={key} className="rifto-stat-card">
                      <span className="rifto-stat-card__label">
                        {key.replaceAll("_", " ")}
                      </span>
                      <strong className="rifto-stat-card__value">
                        {String(value)}
                      </strong>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rifto-admin__muted">
                  No hay métricas disponibles por ahora.
                </p>
              )}
            </div>

            <div className="card rifto-admin-raffle-management">
              <div className="rifto-admin__head">
                <span className="rifto-admin__icon">
                  <FontAwesomeIcon icon={faTicket} />
                </span>
                <div>
                  <h2 className="rifto-admin__title">Control de rifas</h2>
                  <p className="rifto-admin__subtitle">
                    Revisa los boletos, premios y compras de cada rifa. También
                    puedes modificarla o eliminarla.
                  </p>
                </div>
              </div>

              {managementFeedback && (
                <div
                  className={`alert rifto-admin__alert ${
                    managementFeedback.type === "success"
                      ? "alert--success"
                      : "alert--error"
                  }`}
                  role="status"
                >
                  <FontAwesomeIcon
                    icon={
                      managementFeedback.type === "success"
                        ? faCircleCheck
                        : faCircleXmark
                    }
                  />
                  <span>{managementFeedback.text}</span>
                </div>
              )}

              {isLoadingRaffles ? (
                <p className="rifto-admin__muted">Cargando rifas...</p>
              ) : raffles.length === 0 ? (
                <p className="rifto-admin__muted">
                  Todavía no hay rifas registradas. Crea la primera desde la
                  sección “Crear rifa”.
                </p>
              ) : (
                <div className="rifto-admin-raffle-list">
                  {raffles.map((raffle) => {
                    const status = raffle.status ?? "draft";
                    const prizes = raffle.prizes ?? [];
                    const assignedTickets = raffle.assigned_tickets ?? 0;
                    const availableTickets =
                      raffle.available_tickets ??
                      Math.max(0, raffle.total_tickets - assignedTickets);

                    return (
                      <article
                        key={raffle.id}
                        className="rifto-admin-raffle-item"
                      >
                        <div className="rifto-admin-raffle-item__head">
                          <div>
                            <span className="rifto-admin-raffle-item__id">
                              Rifa #{raffle.id}
                            </span>
                            <h3 className="rifto-admin-raffle-item__title">
                              {raffle.title}
                            </h3>
                            {raffle.subtitle && (
                              <p className="rifto-admin-raffle-item__subtitle">
                                {raffle.subtitle}
                              </p>
                            )}
                          </div>
                          <span
                            className={`rifto-admin-raffle-status rifto-admin-raffle-status--${status}`}
                          >
                            {RAFFLE_STATUS_LABELS[status]}
                          </span>
                        </div>

                        <div className="rifto-admin-raffle-item__metrics">
                          <span>
                            <strong>{raffle.total_tickets}</strong> total
                          </span>
                          <span>
                            <strong>{availableTickets}</strong> disponibles
                          </span>
                          <span>
                            <strong>{assignedTickets}</strong> asignados
                          </span>
                          <span>
                            <strong>{raffle.order_count ?? 0}</strong> compras
                          </span>
                          <span>
                            <strong>
                              ${Number(raffle.ticket_price || 0).toFixed(2)}
                            </strong>{" "}
                            por boleto
                          </span>
                        </div>

                        <div className="rifto-admin-raffle-item__prizes">
                          <div className="rifto-admin-raffle-item__prizes-head">
                            <strong>Premios</strong>
                            <span>{prizes.length}</span>
                          </div>
                          {prizes.length > 0 ? (
                            <ul>
                              {prizes.map((prize, index) => (
                                <li key={prize.id ?? `${raffle.id}-${index}`}>
                                  {prize.title}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p>Esta rifa todavía no tiene premios.</p>
                          )}
                        </div>

                        <div className="rifto-admin-raffle-item__actions">
                          <label className="rifto-admin-raffle-status-select">
                            <span>Estado</span>
                            <select
                              className="form-select"
                              value={status}
                              onChange={(event) =>
                                void handleChangeRaffleStatus(
                                  raffle,
                                  event.target.value as
                                    | "active"
                                    | "draft"
                                    | "closed",
                                )
                              }
                              disabled={
                                isUpdatingRaffleId === raffle.id ||
                                isSubmittingRaffle ||
                                isDeletingRaffle
                              }
                            >
                              <option
                                value="active"
                                disabled={
                                  hasActiveRaffle && activeRaffle?.id !== raffle.id
                                }
                              >
                                Activa
                              </option>
                              <option value="draft">Borrador</option>
                              <option value="closed">Cerrada</option>
                            </select>
                          </label>
                          <button
                            type="button"
                            className="btn btn--secondary"
                            onClick={() => handleEditRaffleFromManagement(raffle)}
                            disabled={
                              isSubmittingRaffle ||
                              isDeletingRaffle ||
                              isUpdatingRaffleId !== null
                            }
                          >
                            <FontAwesomeIcon icon={faPenToSquare} />
                            <span>Editar rifa</span>
                          </button>
                          <button
                            type="button"
                            className="btn rifto-admin-delete-btn"
                            onClick={() => handleRequestDeleteRaffle(raffle)}
                            disabled={
                              isSubmittingRaffle ||
                              isDeletingRaffle ||
                              isUpdatingRaffleId !== null
                            }
                          >
                            <FontAwesomeIcon icon={faTrashCan} />
                            <span>Eliminar</span>
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

        <Suspense
          fallback={
            <div className="card rifto-admin__muted">Cargando sección...</div>
          }
        >
          {activeSection === "orders" && (
            <AdminOrdersSection
              orders={orders}
              raffles={raffles}
              isLoading={isLoading}
              errorMessage={errorMessage}
            />
          )}

          {activeSection === "tickets" && (
            <AdminTicketsSection raffles={raffles} token={token ?? ""} />
          )}

          {activeSection === "participants" && (
            <AdminParticipantsSection raffles={raffles} token={token ?? ""} />
          )}

          {activeSection === "users" && (
            <AdminUsersSection
              token={token ?? ""}
              orders={orders}
            />
          )}
        </Suspense>

      <style>{`
        .rifto-admin-layout {
          display: grid;
          grid-template-columns: 260px minmax(0, 1fr);
          min-height: 100vh;
          background-color: var(--bg-page);
        }

        .rifto-admin-sidebar {
          position: sticky;
          top: 0;
          height: 100vh;
          display: flex;
          flex-direction: column;
          overflow-y: auto;
          padding: 24px 18px;
          background-color: var(--bg-dark);
          color: var(--text-inverse);
          border-right: 1px solid var(--border-dark);
        }

        .rifto-admin-sidebar__brand {
          display: flex;
          align-items: center;
          gap: 11px;
          padding: 0 8px 24px;
          border-bottom: 1px solid var(--border-dark);
        }

        .rifto-admin-sidebar__brand-mark {
          width: 38px;
          height: 38px;
          border-radius: var(--radius-sm);
          background-color: var(--accent-mint-soft);
          color: var(--accent-mint);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 1rem;
          flex-shrink: 0;
        }

        .rifto-admin-sidebar__brand-text {
          display: flex;
          flex-direction: column;
          min-width: 0;
        }

        .rifto-admin-sidebar__brand-text strong {
          font-size: 1.12rem;
          letter-spacing: 0.04em;
        }

        .rifto-admin-sidebar__brand-text span {
          color: var(--text-inverse-muted);
          font-size: 0.72rem;
          letter-spacing: 0.05em;
          text-transform: uppercase;
        }

        .rifto-admin-sidebar__label {
          margin: 24px 10px 10px;
          color: var(--text-inverse-muted);
          font-size: 0.72rem;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }

        .rifto-admin-sidebar__menu {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .rifto-admin-sidebar__item {
          width: 100%;
          display: flex;
          align-items: center;
          gap: 10px;
          min-height: 44px;
          padding: 0 12px;
          border: 1px solid transparent;
          border-radius: var(--radius-sm);
          background-color: transparent;
          color: var(--text-inverse-muted);
          font-size: 0.9rem;
          font-weight: 600;
          text-align: left;
          transition: background-color 0.16s ease, color 0.16s ease,
            border-color 0.16s ease;
        }

        .rifto-admin-sidebar__item:hover {
          background-color: rgba(255, 255, 255, 0.06);
          color: var(--text-inverse);
        }

        .rifto-admin-sidebar__item--active,
        .rifto-admin-sidebar__item--active:hover {
          background-color: var(--accent-mint-soft);
          border-color: rgba(94, 234, 212, 0.2);
          color: var(--accent-mint);
        }

        .rifto-admin-sidebar__footer {
          margin-top: auto;
          padding-top: 18px;
          border-top: 1px solid var(--border-dark);
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .rifto-admin-sidebar__store-link,
        .rifto-admin-sidebar__logout {
          display: flex;
          align-items: center;
          gap: 9px;
          width: 100%;
          min-height: 40px;
          padding: 0 10px;
          border-radius: var(--radius-sm);
          color: var(--text-inverse-muted);
          font-size: 0.86rem;
          font-weight: 600;
          transition: background-color 0.16s ease, color 0.16s ease;
        }

        .rifto-admin-sidebar__store-link:hover,
        .rifto-admin-sidebar__logout:hover {
          background-color: rgba(255, 255, 255, 0.06);
          color: var(--text-inverse);
        }

        .rifto-admin-sidebar__logout {
          border: none;
          background-color: transparent;
          cursor: pointer;
        }

        .rifto-admin-sidebar__user {
          padding: 0 10px;
          color: var(--text-inverse-muted);
          font-size: 0.76rem;
          overflow-wrap: anywhere;
        }

        .rifto-admin-content {
          min-width: 0;
          padding: 32px clamp(20px, 4vw, 48px);
        }

        .rifto-admin-content > .card {
          width: 100%;
          max-width: 1180px;
          margin: 0 auto;
        }

        .rifto-admin-metrics {
          margin-top: 0;
        }

        .rifto-admin-raffle-management {
          margin-top: 24px;
        }

        .rifto-admin-raffle-list {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(min(320px, 100%), 1fr));
          gap: 16px;
        }

        .rifto-admin-raffle-item {
          display: flex;
          flex-direction: column;
          gap: 16px;
          padding: 18px;
          border: 1px solid var(--border-light);
          border-radius: var(--radius-md);
          background-color: var(--bg-surface);
        }

        .rifto-admin-raffle-item__head {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
        }

        .rifto-admin-raffle-item__id {
          display: block;
          margin-bottom: 3px;
          color: var(--text-muted);
          font-size: 0.72rem;
          font-weight: 700;
          letter-spacing: 0.06em;
          text-transform: uppercase;
        }

        .rifto-admin-raffle-item__title {
          margin: 0;
          font-size: 1.05rem;
          font-weight: 800;
          color: var(--text-primary);
        }

        .rifto-admin-raffle-item__subtitle {
          margin: 4px 0 0;
          color: var(--text-secondary);
          font-size: 0.84rem;
        }

        .rifto-admin-raffle-status {
          display: inline-flex;
          align-items: center;
          min-height: 28px;
          padding: 0 10px;
          border-radius: var(--radius-full);
          font-size: 0.74rem;
          font-weight: 800;
          white-space: nowrap;
          flex-shrink: 0;
        }

        .rifto-admin-raffle-status--active {
          background-color: var(--accent-primary-soft);
          color: var(--accent-primary-hover);
        }

        .rifto-admin-raffle-status--draft {
          background-color: #fef3c7;
          color: #92400e;
        }

        .rifto-admin-raffle-status--closed {
          background-color: var(--danger-bg);
          color: var(--danger-text);
        }

        .rifto-admin-raffle-item__metrics {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }

        .rifto-admin-raffle-item__metrics span {
          display: inline-flex;
          align-items: baseline;
          gap: 4px;
          padding: 5px 9px;
          border-radius: var(--radius-xs);
          background-color: var(--bg-subtle);
          color: var(--text-secondary);
          font-size: 0.74rem;
        }

        .rifto-admin-raffle-item__metrics strong {
          color: var(--text-primary);
          font-family: var(--font-mono);
          font-size: 0.82rem;
        }

        .rifto-admin-raffle-item__prizes {
          padding: 12px 14px;
          border-radius: var(--radius-sm);
          background-color: var(--bg-subtle);
        }

        .rifto-admin-raffle-item__prizes-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          margin-bottom: 8px;
          font-size: 0.84rem;
        }

        .rifto-admin-raffle-item__prizes-head span {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 24px;
          height: 24px;
          border-radius: var(--radius-full);
          background-color: var(--bg-surface);
          color: var(--text-secondary);
          font-size: 0.74rem;
          font-weight: 700;
        }

        .rifto-admin-raffle-item__prizes ul {
          margin: 0;
          padding-left: 18px;
          color: var(--text-secondary);
          font-size: 0.82rem;
        }

        .rifto-admin-raffle-item__prizes li + li {
          margin-top: 3px;
        }

        .rifto-admin-raffle-item__prizes p {
          margin: 0;
          color: var(--text-muted);
          font-size: 0.82rem;
        }

        .rifto-admin-raffle-item__actions {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin-top: auto;
          padding-top: 2px;
        }

        .rifto-admin-raffle-item__actions .btn {
          height: 38px;
          font-size: 0.82rem;
        }

        .rifto-admin-raffle-status-select {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          margin-right: auto;
          color: var(--text-secondary);
          font-size: 0.78rem;
          font-weight: 600;
        }

        .rifto-admin-raffle-status-select .form-select {
          width: 116px;
          height: 38px;
          padding: 0 28px 0 10px;
          font-size: 0.8rem;
        }

        .rifto-admin-delete-btn {
          background-color: var(--danger-bg);
          border-color: var(--danger-border);
          color: var(--danger-text);
        }

        .rifto-admin-delete-btn:hover:not(:disabled) {
          background-color: #fee2e2;
          color: #991b1b;
        }

        .rifto-admin-delete-overlay {
          position: fixed;
          inset: 0;
          z-index: 1100;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          background-color: rgba(15, 20, 25, 0.62);
        }

        .rifto-admin-delete-modal {
          width: min(480px, 100%);
          padding: 24px;
          border-radius: var(--radius-lg);
          background-color: var(--bg-surface);
          box-shadow: 0 24px 70px rgba(0, 0, 0, 0.28);
        }

        .rifto-admin-delete-modal__icon {
          width: 46px;
          height: 46px;
          margin-bottom: 14px;
          border-radius: var(--radius-sm);
          background-color: var(--danger-bg);
          color: var(--danger-text);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 1.2rem;
        }

        .rifto-admin-delete-modal h2 {
          margin: 0;
          font-size: 1.3rem;
          font-weight: 800;
        }

        .rifto-admin-delete-modal > p {
          margin: 8px 0 0;
          color: var(--text-secondary);
          font-size: 0.92rem;
        }

        .rifto-admin-delete-modal__summary {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 8px;
          margin-top: 18px;
        }

        .rifto-admin-delete-modal__summary span {
          display: flex;
          flex-direction: column;
          gap: 2px;
          padding: 10px;
          border-radius: var(--radius-sm);
          background-color: var(--bg-subtle);
          color: var(--text-secondary);
          font-size: 0.74rem;
          text-align: center;
        }

        .rifto-admin-delete-modal__summary strong {
          color: var(--text-primary);
          font-family: var(--font-mono);
          font-size: 1rem;
        }

        .rifto-admin-delete-modal__warning {
          padding: 12px 14px;
          border: 1px solid var(--danger-border);
          border-radius: var(--radius-sm);
          background-color: var(--danger-bg);
          color: var(--danger-text) !important;
          font-size: 0.82rem !important;
        }

        .rifto-admin-delete-modal .alert {
          margin-top: 14px;
        }

        .rifto-admin-delete-modal__actions {
          display: flex;
          justify-content: flex-end;
          gap: 8px;
          margin-top: 20px;
        }

        .rifto-admin__head {
          display: flex;
          align-items: center;
          gap: 14px;
          margin-bottom: 22px;
        }

        .rifto-admin__icon {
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

        .rifto-admin__title {
          margin: 0;
          font-size: 1.45rem;
          font-weight: 800;
        }

        .rifto-admin__subtitle {
          margin: 3px 0 0;
          font-size: 0.92rem;
          color: var(--text-secondary);
        }

        .rifto-admin-raffle-select {
          margin-bottom: 18px;
        }

        .form-textarea {
          padding: 12px 14px;
          border-radius: var(--radius-sm);
          border: 1px solid var(--border-light);
          background-color: var(--bg-surface);
          color: var(--text-primary);
          font-size: 0.95rem;
          resize: vertical;
        }

        .form-textarea:focus {
          outline: none;
          border-color: var(--accent-primary);
          box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.16);
        }

        .rifto-image-inputs {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
        }

        .rifto-image-url-input {
          flex: 1 1 240px;
        }

        .rifto-upload-btn {
          white-space: nowrap;
        }

        .rifto-admin__field-hint {
          margin-top: 6px;
          color: var(--text-secondary);
          font-size: 0.82rem;
          line-height: 1.4;
        }

        .rifto-image-preview {
          margin-top: 12px;
          max-width: 320px;
          border-radius: var(--radius-md);
          overflow: hidden;
          border: 1px solid var(--border-light);
          background-color: var(--bg-subtle);
        }

        .rifto-image-preview img {
          width: 100%;
          height: 170px;
          object-fit: cover;
          display: block;
        }

        .rifto-image-preview__note {
          margin: 0;
          padding: 8px 12px;
          font-size: 0.8rem;
          color: var(--text-secondary);
          border-top: 1px solid var(--border-light);
        }

        .rifto-prizes-form {
          border-top: 1px solid var(--border-light);
          padding-top: 20px;
          margin-top: 4px;
        }

        .rifto-prizes-form__title {
          margin: 0;
          font-size: 1.15rem;
          font-weight: 800;
        }

        .rifto-prizes-form__subtitle {
          margin: 4px 0 16px;
          font-size: 0.9rem;
          color: var(--text-secondary);
        }

        .rifto-prizes-form__list {
          display: flex;
          flex-direction: column;
          gap: 18px;
        }

        .rifto-prize-form {
          border: 1px solid var(--border-light);
          border-radius: var(--radius-md);
          padding: 16px;
          background-color: var(--bg-subtle);
        }

        .rifto-prize-form__title {
          margin: 0 0 12px;
          font-size: 0.98rem;
          font-weight: 800;
          color: var(--accent-primary-hover);
        }

        .rifto-admin__alert {
          margin-top: 18px;
        }

        .rifto-admin__muted {
          color: var(--text-secondary);
          font-size: 0.92rem;
        }

        .rifto-stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
          gap: 14px;
          margin-bottom: 24px;
        }

        .rifto-stat-card {
          background-color: var(--bg-subtle);
          border: 1px solid var(--border-light);
          border-radius: var(--radius-md);
          padding: 16px;
        }

        .rifto-stat-card__label {
          display: block;
          font-size: 0.8rem;
          text-transform: capitalize;
          color: var(--text-secondary);
          margin-bottom: 6px;
        }

        .rifto-stat-card__value {
          font-size: 1.35rem;
          font-weight: 800;
          color: var(--text-primary);
        }

        .rifto-orders-section__head {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 12px;
        }

        .rifto-orders-section__head h2 {
          margin: 0;
          font-size: 1.15rem;
          font-weight: 700;
        }

        .rifto-table-wrap {
          overflow-x: auto;
          border: 1px solid var(--border-light);
          border-radius: var(--radius-md);
        }

        .rifto-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 0.92rem;
        }

        .rifto-table th,
        .rifto-table td {
          padding: 12px 14px;
          text-align: left;
          border-bottom: 1px solid var(--border-light);
        }

        .rifto-table th {
          background-color: var(--bg-subtle);
          font-weight: 700;
          color: var(--text-secondary);
        }

        .rifto-table tbody tr:last-child td {
          border-bottom: none;
        }

        .rifto-mono {
          font-family: var(--font-mono);
          font-weight: 700;
        }

        @media (max-width: 900px) {
          .rifto-admin-layout {
            grid-template-columns: 1fr;
          }

          .rifto-admin-sidebar {
            position: relative;
            height: auto;
            padding: 16px;
          }

          .rifto-admin-sidebar__brand {
            padding: 0 0 14px;
          }

          .rifto-admin-sidebar__label {
            margin: 14px 8px 8px;
          }

          .rifto-admin-sidebar__menu {
            flex-direction: row;
            overflow-x: auto;
            padding-bottom: 4px;
          }

          .rifto-admin-sidebar__item {
            width: auto;
            min-width: max-content;
            flex-shrink: 0;
          }

          .rifto-admin-sidebar__footer {
            margin-top: 14px;
            padding-top: 14px;
            flex-direction: row;
            align-items: center;
            flex-wrap: wrap;
          }

          .rifto-admin-sidebar__store-link,
          .rifto-admin-sidebar__logout {
            width: auto;
          }

          .rifto-admin-sidebar__user {
            flex: 1;
          }

          .rifto-admin-content {
            padding: 20px 16px 32px;
          }
        }
      `}</style>
      </div>

      {rafflePendingDelete && (
        <div
          className="rifto-admin-delete-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              handleCancelDeleteRaffle();
            }
          }}
        >
          <div
            className="rifto-admin-delete-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="rifto-delete-raffle-title"
          >
            <div className="rifto-admin-delete-modal__icon">
              <FontAwesomeIcon icon={faCircleXmark} />
            </div>
            <h2 id="rifto-delete-raffle-title">Eliminar rifa</h2>
            <p>
              Vas a eliminar <strong>{rafflePendingDelete.title}</strong> y
              todos sus datos relacionados.
            </p>

            <div className="rifto-admin-delete-modal__summary">
              <span>
                <strong>{rafflePendingDelete.total_tickets}</strong> boletos
              </span>
              <span>
                <strong>{rafflePendingDelete.prizes?.length ?? 0}</strong> premios
              </span>
              <span>
                <strong>{rafflePendingDelete.order_count ?? 0}</strong> órdenes
              </span>
            </div>

            <p className="rifto-admin-delete-modal__warning">
              Esta acción es permanente y también eliminará las compras y
              comprobantes asociados a esta rifa.
            </p>

            {managementFeedback?.type === "error" && (
              <div className="alert alert--error" role="alert">
                <FontAwesomeIcon icon={faCircleXmark} />
                <span>{managementFeedback.text}</span>
              </div>
            )}

            <div className="rifto-admin-delete-modal__actions">
              <button
                type="button"
                className="btn btn--secondary"
                onClick={handleCancelDeleteRaffle}
                disabled={isDeletingRaffle}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn rifto-admin-delete-btn"
                onClick={() => void handleConfirmDeleteRaffle()}
                disabled={isDeletingRaffle}
              >
                <FontAwesomeIcon icon={faTrashCan} />
                <span>
                  {isDeletingRaffle ? "Eliminando..." : "Eliminar rifa"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
