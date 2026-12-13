import { useEffect, useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faMagnifyingGlass,
  faUsers,
} from "@fortawesome/free-solid-svg-icons";
import { riftoApi } from "../services/api";
import type { AdminUser } from "../types/rifto";

interface AdminUsersSectionProps {
  token: string;
  orders: Record<string, unknown>[];
}

type AccessUserType = "admin" | "registered" | "participant";
type AccessUserFilter = "all" | "admin" | "buyers";

interface AccessUser {
  key: string;
  id: number | null;
  name: string;
  email: string;
  type: AccessUserType;
  orderCount: number;
  totalSpent: number;
  lastOrderAt: string | null;
}

interface BuyerSummary {
  name: string;
  email: string;
  orderCount: number;
  totalSpent: number;
  lastOrderAt: string | null;
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function AdminUsersSection({
  token,
  orders,
}: AdminUsersSectionProps) {
  const [registeredUsers, setRegisteredUsers] = useState<AdminUser[]>([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<AccessUserFilter>("all");
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;

    let active = true;
    void riftoApi
      .getAdminUsers(token)
      .then((data) => {
        if (!active) return;
        setRegisteredUsers(data);
        setErrorMessage(null);
      })
      .catch((error) => {
        if (!active) return;
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "No fue posible cargar los usuarios.",
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const buyers = useMemo(() => {
    const buyerMap = new Map<string, BuyerSummary>();

    for (const order of orders) {
      if (
        order.payment_status !== "approved" &&
        order.payment_status !== "rejected"
      )
        continue;

      const email = normalizeEmail(String(order.buyer_email ?? ""));
      if (!email) continue;

      const current = buyerMap.get(email);
      const createdAt = order.created_at
        ? new Date(String(order.created_at))
        : null;
      const createdAtValue =
        createdAt && !Number.isNaN(createdAt.getTime())
          ? createdAt.toISOString()
          : null;

      const isApproved = order.payment_status === "approved";

      if (current) {
        current.orderCount += 1;
        if (isApproved) {
          current.totalSpent += Number(order.total_amount ?? 0);
        }
        if (
          createdAtValue &&
          (!current.lastOrderAt || createdAtValue > current.lastOrderAt)
        ) {
          current.lastOrderAt = createdAtValue;
        }
        if (!current.name && order.buyer_name) {
          current.name = String(order.buyer_name);
        }
      } else {
        buyerMap.set(email, {
          name: String(order.buyer_name ?? "Sin nombre"),
          email,
          orderCount: 1,
          totalSpent: isApproved ? Number(order.total_amount ?? 0) : 0,
          lastOrderAt: createdAtValue,
        });
      }
    }

    return buyerMap;
  }, [orders]);

  const accessUsers = useMemo<AccessUser[]>(() => {
    const registeredEmails = new Set(
      registeredUsers.map((user) => normalizeEmail(user.email)),
    );
    const result: AccessUser[] = registeredUsers.map((user) => {
      const buyer = buyers.get(normalizeEmail(user.email));
      return {
        key: `account-${user.id}`,
        id: user.id,
        name: user.name || buyer?.name || "Sin nombre",
        email: user.email,
        type: user.role === "admin" ? "admin" : "registered",
        orderCount: buyer?.orderCount ?? 0,
        totalSpent: buyer?.totalSpent ?? 0,
        lastOrderAt: buyer?.lastOrderAt ?? null,
      };
    });

    for (const [email, buyer] of buyers) {
      if (registeredEmails.has(email)) continue;
      result.push({
        key: `buyer-${email}`,
        id: null,
        name: buyer.name || "Sin nombre",
        email: buyer.email,
        type: "participant",
        orderCount: buyer.orderCount,
        totalSpent: buyer.totalSpent,
        lastOrderAt: buyer.lastOrderAt,
      });
    }

    return result.sort((first, second) => {
      if (first.type === "admin" && second.type !== "admin") return -1;
      if (second.type === "admin" && first.type !== "admin") return 1;
      return second.orderCount - first.orderCount;
    });
  }, [buyers, registeredUsers]);

  const filteredUsers = useMemo(() => {
    const cleanSearch = search.trim().toLowerCase();

    return accessUsers.filter((user) => {
      if (roleFilter === "admin" && user.type !== "admin") return false;
      if (roleFilter === "buyers" && user.orderCount === 0) return false;
      if (!cleanSearch) return true;

      return [user.name, user.email, user.type].some((value) =>
        value.toLowerCase().includes(cleanSearch),
      );
    });
  }, [accessUsers, roleFilter, search]);

  const adminCount = accessUsers.filter(
    (user) => user.type === "admin",
  ).length;

  return (
    <section className="card rifto-admin-operation" aria-label="Usuarios">
      <div className="rifto-admin__head">
        <span className="rifto-admin__icon">
          <FontAwesomeIcon icon={faUsers} />
        </span>
        <div>
          <h2 className="rifto-admin__title">Usuarios y acceso</h2>
          <p className="rifto-admin__subtitle">
            Consulta administradores, cuentas registradas y personas que
            compraron boletos.
          </p>
        </div>
      </div>

      {errorMessage && (
        <div className="alert alert--error rifto-admin__alert" role="alert">
          {errorMessage}
        </div>
      )}

      <div className="rifto-admin-users-summary">
        <div>
          <span>Cuentas registradas</span>
          <strong>{registeredUsers.length}</strong>
        </div>
        <div>
          <span>Administradores</span>
          <strong>{adminCount}</strong>
        </div>
        <div>
          <span>Compradores únicos</span>
          <strong>{buyers.size}</strong>
        </div>
      </div>

      <div className="rifto-admin-users-toolbar">
        <div className="rifto-admin-search__input">
          <FontAwesomeIcon icon={faMagnifyingGlass} />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar por nombre, correo o tipo..."
            aria-label="Buscar usuario o comprador"
          />
        </div>

        <div
          className="rifto-admin-filter-group"
          role="group"
          aria-label="Filtrar usuarios por tipo"
        >
          {(
            [
              ["all", "Todos"],
              ["admin", "Administradores"],
              ["buyers", "Compradores"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={`btn ${
                roleFilter === value ? "btn--dark" : "btn--ghost"
              }`}
              onClick={() => setRoleFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <p className="rifto-admin__muted">Cargando usuarios...</p>
      ) : filteredUsers.length === 0 ? (
        <p className="rifto-admin__muted">
          No se encontraron usuarios para los filtros seleccionados.
        </p>
      ) : (
        <div className="rifto-admin-table-wrap">
          <table className="rifto-admin-table">
            <thead>
              <tr>
                <th>Usuario / comprador</th>
                <th>Tipo</th>
                <th>Correo</th>
                <th>Compras</th>
                <th>Total comprado</th>
                <th>Última compra</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((user) => (
                <tr key={user.key}>
                  <td>
                    <strong>{user.name}</strong>
                    {user.id && <small>ID de cuenta: {user.id}</small>}
                  </td>
                  <td>
                    <span
                      className={`rifto-admin-user-role rifto-admin-user-role--${user.type}`}
                    >
                      {user.type === "admin"
                        ? "Administrador"
                        : user.type === "registered"
                          ? "Cuenta registrada"
                          : "Comprador"}
                    </span>
                  </td>
                  <td>{user.email}</td>
                  <td>{user.orderCount}</td>
                  <td>${user.totalSpent.toFixed(2)}</td>
                  <td>
                    {user.lastOrderAt
                      ? new Date(user.lastOrderAt).toLocaleDateString("es")
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="rifto-admin-users-note">
        El directorio reúne administradores, cuentas registradas y personas
        que compraron boletos.
      </p>

      <style>{`
        .rifto-admin-users-summary {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 10px;
          margin-bottom: 16px;
        }

        .rifto-admin-users-summary > div {
          padding: 13px 14px;
          border-radius: var(--radius-sm);
          background-color: var(--bg-subtle);
        }

        .rifto-admin-users-summary span {
          display: block;
          color: var(--text-secondary);
          font-size: 0.72rem;
        }

        .rifto-admin-users-summary strong {
          font-family: var(--font-mono);
          font-size: 1.2rem;
        }

        .rifto-admin-users-toolbar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          flex-wrap: wrap;
          margin-bottom: 16px;
        }

        .rifto-admin-search__input {
          position: relative;
          flex: 1 1 280px;
          max-width: 440px;
        }

        .rifto-admin-search__input svg {
          position: absolute;
          left: 12px;
          top: 50%;
          transform: translateY(-50%);
          color: var(--text-muted);
        }

        .rifto-admin-search__input input {
          width: 100%;
          height: 44px;
          padding: 0 12px 0 38px;
          border: 1px solid var(--border-light);
          border-radius: var(--radius-sm);
          background-color: var(--bg-surface);
        }

        .rifto-admin-filter-group {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }

        .rifto-admin-filter-group .btn {
          height: 38px;
          font-size: 0.82rem;
        }

        .rifto-admin-table-wrap {
          overflow-x: auto;
          border: 1px solid var(--border-light);
          border-radius: var(--radius-md);
        }

        .rifto-admin-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 0.84rem;
        }

        .rifto-admin-table th,
        .rifto-admin-table td {
          padding: 11px 12px;
          border-bottom: 1px solid var(--border-light);
          text-align: left;
        }

        .rifto-admin-table th {
          background-color: var(--bg-subtle);
          color: var(--text-secondary);
          font-size: 0.74rem;
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }

        .rifto-admin-table tbody tr:last-child td {
          border-bottom: none;
        }

        .rifto-admin-table td strong,
        .rifto-admin-table td small {
          display: block;
        }

        .rifto-admin-table td small {
          margin-top: 2px;
          color: var(--text-muted);
          font-size: 0.72rem;
        }

        .rifto-admin-user-role {
          display: inline-flex;
          padding: 4px 8px;
          border-radius: var(--radius-full);
          font-size: 0.7rem;
          font-weight: 800;
          white-space: nowrap;
        }

        .rifto-admin-user-role--admin {
          background-color: var(--accent-primary-soft);
          color: var(--accent-primary-hover);
        }

        .rifto-admin-user-role--registered {
          background-color: #dbeafe;
          color: #1d4ed8;
        }

        .rifto-admin-user-role--participant {
          background-color: var(--bg-subtle);
          color: var(--text-secondary);
        }

        .rifto-admin-users-note {
          margin: 14px 0 0;
          color: var(--text-muted);
          font-size: 0.76rem;
        }

        @media (max-width: 800px) {
          .rifto-admin-users-summary {
            grid-template-columns: repeat(2, 1fr);
          }
        }

        @media (max-width: 480px) {
          .rifto-admin-users-summary {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </section>
  );
}
