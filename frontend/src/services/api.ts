import type {
  AdminDashboardStats,
  AdminParticipant,
  AdminTicketInventory,
  AdminUser,
  CreateOrderPayload,
  CreateRafflePayload,
  DeleteRaffleResult,
  LoginResponse,
  OrderReceipt,
  Raffle,
  Ticket,
  TicketStatus,
  UpdateRafflePayload,
} from "../types/rifto";

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:3000/api"
).replace(/\/+$/, "");

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  token?: string | null;
}

async function request<T>(
  endpoint: string,
  options: RequestOptions = {},
): Promise<T> {
  const { method = "GET", body, token } = options;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  let data: unknown;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    data = await response.json();
  } else {
    const text = await response.text();
    data = text ? { message: text } : null;
  }

  if (!response.ok) {
    const errorObj = (data && typeof data === "object" ? data : {}) as Record<
      string,
      unknown
    >;
    const message =
      (typeof errorObj.message === "string" && errorObj.message) ||
      (typeof errorObj.error === "string" && errorObj.error) ||
      `Error en la solicitud (${response.status})`;

    throw new ApiError(message, response.status, data);
  }

  return data as T;
}

function normalizeRaffle(raw: unknown): Raffle {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  const nestedRaffle =
    obj.raffle && typeof obj.raffle === "object"
      ? (obj.raffle as Record<string, unknown>)
      : obj;

  const totalTickets = Number(
    nestedRaffle.total_tickets ?? obj.total_tickets ?? 0,
  );
  const assignedTickets = Number(
    nestedRaffle.assigned_tickets ?? obj.assigned_tickets ?? 0,
  );
  const availableTickets =
    nestedRaffle.available_tickets !== undefined
      ? Number(nestedRaffle.available_tickets)
      : Math.max(0, totalTickets - assignedTickets);

  const prizesSource = Array.isArray(nestedRaffle.prizes)
    ? nestedRaffle.prizes
    : Array.isArray(obj.prizes)
      ? obj.prizes
      : [];

  return {
    id: Number(nestedRaffle.id ?? 1),
    title: String(nestedRaffle.title ?? "Sorteo Principal"),
    subtitle: nestedRaffle.subtitle ? String(nestedRaffle.subtitle) : null,
    description: nestedRaffle.description
      ? String(nestedRaffle.description)
      : null,
    ticket_price: Number(nestedRaffle.ticket_price ?? 0),
    total_tickets: totalTickets,
    assigned_tickets: assignedTickets,
    available_tickets: availableTickets,
    order_count: Number(nestedRaffle.order_count ?? obj.order_count ?? 0),
    banner_url: nestedRaffle.banner_url
      ? String(nestedRaffle.banner_url)
      : null,
    status: (nestedRaffle.status as Raffle["status"]) ?? "active",
    draws_at: nestedRaffle.draws_at ? String(nestedRaffle.draws_at) : null,
    prizes: prizesSource.map((p, idx) => {
      const prize = (p && typeof p === "object" ? p : {}) as Record<
        string,
        unknown
      >;
      return {
        id: Number(prize.id ?? idx + 1),
        raffle_id: Number(prize.raffle_id ?? nestedRaffle.id ?? 1),
        title: String(prize.title ?? `Premio ${idx + 1}`),
        description: prize.description ? String(prize.description) : null,
        position:
          prize.position !== undefined ? Number(prize.position) : idx + 1,
        image_url: prize.image_url ? String(prize.image_url) : null,
      };
    }),
  };
}

function normalizeTicket(raw: unknown, fallbackRaffleId: number): Ticket {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  const code = String(obj.ticket_code ?? obj.code ?? "").padStart(5, "0");
  const status: TicketStatus =
    obj.status === "assigned" ? "assigned" : "available";

  return {
    id: obj.id !== undefined ? Number(obj.id) : undefined,
    raffle_id: Number(obj.raffle_id ?? fallbackRaffleId),
    ticket_code: code,
    status,
    order_id:
      obj.order_id !== undefined && obj.order_id !== null
        ? Number(obj.order_id)
        : null,
  };
}

function normalizeOrderReceipt(raw: unknown): OrderReceipt {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;
  const order =
    obj.order && typeof obj.order === "object"
      ? (obj.order as Record<string, unknown>)
      : obj;

  const rawCodes = Array.isArray(order.ticket_codes)
    ? order.ticket_codes
    : Array.isArray(obj.ticket_codes)
      ? obj.ticket_codes
      : Array.isArray(order.tickets)
        ? order.tickets
        : [];

  const ticketCodes = rawCodes
    .map((item) => {
      if (typeof item === "string" || typeof item === "number") {
        return String(item).padStart(5, "0");
      }
      if (item && typeof item === "object") {
        const t = item as Record<string, unknown>;
        return String(t.ticket_code ?? t.code ?? "").padStart(5, "0");
      }
      return "";
    })
    .filter(Boolean);

  return {
    id: order.id !== undefined ? Number(order.id) : undefined,
    receipt_code: String(order.receipt_code ?? obj.receipt_code ?? ""),
    raffle_id: Number(order.raffle_id ?? 1),
    raffle_title: order.raffle_title ? String(order.raffle_title) : undefined,
    buyer_name: String(order.buyer_name ?? ""),
    buyer_email: String(order.buyer_email ?? ""),
    buyer_phone: order.buyer_phone ? String(order.buyer_phone) : null,
    ticket_codes: ticketCodes,
    total_amount: Number(order.total_amount ?? 0),
    payment_status:
      order.payment_status === "rejected" ? "rejected" : "approved",
    created_at: String(order.created_at ?? new Date().toISOString()),
  };
}

export const riftoApi = {
  async getActiveRaffle(): Promise<Raffle> {
    const data = await request<unknown>("/raffles/active");
    return normalizeRaffle(data);
  },

  async getRaffleTickets(
    raffleId: number,
    status?: TicketStatus,
  ): Promise<Ticket[]> {
    const query = status ? `?status=${encodeURIComponent(status)}` : "";
    const data = await request<unknown>(`/raffles/${raffleId}/tickets${query}`);
    const list = Array.isArray(data)
      ? data
      : data &&
          typeof data === "object" &&
          Array.isArray((data as Record<string, unknown>).tickets)
        ? ((data as Record<string, unknown>).tickets as unknown[])
        : [];

    return list.map((item) => normalizeTicket(item, raffleId));
  },

  async createOrder(payload: CreateOrderPayload): Promise<OrderReceipt> {
    const data = await request<unknown>("/orders", {
      method: "POST",
      body: {
        ...payload,
        payment_status: payload.payment_status ?? "approved",
      },
    });
    return normalizeOrderReceipt(data);
  },

  async createRaffle(
    payload: CreateRafflePayload,
    token: string,
  ): Promise<Raffle> {
    const data = await request<unknown>("/admin/raffles", {
      method: "POST",
      body: payload,
      token,
    });
    return normalizeRaffle(data);
  },

  async updateRaffle(
    raffleId: number,
    payload: UpdateRafflePayload,
    token: string,
  ): Promise<Raffle> {
    const data = await request<unknown>(`/admin/raffles/${raffleId}`, {
      method: "PATCH",
      body: payload,
      token,
    });
    return normalizeRaffle(data);
  },

  async deleteAdminRaffle(
    raffleId: number,
    token: string,
  ): Promise<DeleteRaffleResult> {
    return request<DeleteRaffleResult>(`/admin/raffles/${raffleId}`, {
      method: "DELETE",
      token,
    });
  },

  async getAdminRaffles(token: string): Promise<Raffle[]> {
    const data = await request<unknown>("/admin/raffles", { token });
    const list = Array.isArray(data)
      ? data
      : data &&
          typeof data === "object" &&
          Array.isArray((data as Record<string, unknown>).raffles)
        ? ((data as Record<string, unknown>).raffles as unknown[])
        : [];
    return list.map((item) => normalizeRaffle(item));
  },

  async getAdminRaffle(raffleId: number, token: string): Promise<Raffle> {
    const data = await request<unknown>(`/admin/raffles/${raffleId}`, {
      token,
    });
    return normalizeRaffle(data);
  },

  async getAdminTicketInventory(
    raffleId: number,
    token: string,
    options: {
      page?: number;
      pageSize?: number;
      status?: TicketStatus | "all";
      search?: string;
    } = {},
  ): Promise<AdminTicketInventory> {
    const query = new URLSearchParams();
    query.set("page", String(options.page ?? 1));
    query.set("page_size", String(options.pageSize ?? 50));
    if (options.status && options.status !== "all") {
      query.set("status", options.status);
    }
    if (options.search?.trim()) {
      query.set("search", options.search.trim());
    }

    const data = await request<unknown>(
      `/admin/raffles/${raffleId}/tickets?${query.toString()}`,
      { token },
    );
    const obj = (data && typeof data === "object" ? data : {}) as Record<
      string,
      unknown
    >;
    const rawTickets = Array.isArray(obj.tickets) ? obj.tickets : [];
    const rawSummary = (
      obj.summary && typeof obj.summary === "object" ? obj.summary : {}
    ) as Record<string, unknown>;
    const rawPagination = (
      obj.pagination && typeof obj.pagination === "object"
        ? obj.pagination
        : {}
    ) as Record<string, unknown>;

    return {
      tickets: rawTickets.map((ticket) => normalizeTicket(ticket, raffleId)),
      summary: {
        total: Number(rawSummary.total ?? 0),
        available: Number(rawSummary.available ?? 0),
        assigned: Number(rawSummary.assigned ?? 0),
      },
      pagination: {
        page: Number(rawPagination.page ?? 1),
        page_size: Number(rawPagination.page_size ?? 50),
        total_items: Number(rawPagination.total_items ?? 0),
        total_pages: Number(rawPagination.total_pages ?? 1),
      },
    };
  },

  async getAdminParticipants(
    raffleId: number,
    token: string,
  ): Promise<AdminParticipant[]> {
    const data = await request<unknown>(
      `/admin/raffles/${raffleId}/participants`,
      { token },
    );
    const list = Array.isArray(data)
      ? data
      : data &&
          typeof data === "object" &&
          Array.isArray((data as Record<string, unknown>).participants)
        ? ((data as Record<string, unknown>).participants as unknown[])
        : [];

    return list.map((item) => {
      const participant = (item && typeof item === "object" ? item : {}) as Record<
        string,
        unknown
      >;
      return {
        order_id: Number(participant.order_id ?? 0),
        buyer_name: String(participant.buyer_name ?? "—"),
        buyer_email: String(participant.buyer_email ?? "—"),
        buyer_phone: participant.buyer_phone
          ? String(participant.buyer_phone)
          : null,
        ticket_count: Number(participant.ticket_count ?? 0),
        total_amount: Number(participant.total_amount ?? 0),
        payment_status:
          participant.payment_status === "rejected" ? "rejected" : "approved",
        receipt_code: String(participant.receipt_code ?? "—"),
        created_at: String(participant.created_at ?? ""),
        assigned_tickets: Array.isArray(participant.assigned_tickets)
          ? participant.assigned_tickets.map(String)
          : [],
      };
    });
  },

  async getAdminUsers(token: string): Promise<AdminUser[]> {
    const data = await request<unknown>("/auth/admin/users", { token });
    const list = Array.isArray(data)
      ? data
      : data &&
          typeof data === "object" &&
          Array.isArray((data as Record<string, unknown>).users)
        ? ((data as Record<string, unknown>).users as unknown[])
        : [];

    return list.map((item) => {
      const user = (item && typeof item === "object" ? item : {}) as Record<
        string,
        unknown
      >;
      return {
        id: Number(user.id ?? 0),
        name: user.name ? String(user.name) : null,
        email: String(user.email ?? "—"),
        role: String(user.role ?? "user"),
        created_at: String(user.created_at ?? ""),
      };
    });
  },

  async getOrderByReceiptCode(receiptCode: string): Promise<OrderReceipt> {
    const cleanCode = encodeURIComponent(receiptCode.trim());
    const data = await request<unknown>(`/orders/${cleanCode}`);
    return normalizeOrderReceipt(data);
  },

  async login(email: string, password: string): Promise<LoginResponse> {
    return request<LoginResponse>("/auth/login", {
      method: "POST",
      body: { email, password },
    });
  },

  async getAdminDashboard(token: string): Promise<AdminDashboardStats> {
    return request<AdminDashboardStats>("/admin/dashboard", { token });
  },

  async getAdminOrders(token: string): Promise<unknown> {
    return request<unknown>("/admin/orders", { token });
  },
};
