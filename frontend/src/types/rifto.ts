export type TicketStatus = "available" | "assigned";

export type PaymentStatus = "approved" | "rejected";

export interface Prize {
  id: number;
  raffle_id: number;
  title: string;
  description?: string | null;
  position?: number | null;
  image_url?: string | null;
}

export interface Ticket {
  id?: number;
  raffle_id: number;
  ticket_code: string;
  status: TicketStatus;
  order_id?: number | null;
}

export interface Raffle {
  id: number;
  title: string;
  subtitle?: string | null;
  description?: string | null;
  ticket_price: number;
  total_tickets: number;
  assigned_tickets?: number;
  available_tickets?: number;
  banner_url?: string | null;
  status?: "active" | "draft" | "closed";
  draws_at?: string | null;
  prizes?: Prize[];
}

export interface CreateOrderPayload {
  raffle_id: number;
  buyer_name: string;
  buyer_email: string;
  buyer_phone?: string;
  ticket_codes: string[];
  payment_status?: PaymentStatus;
}

export interface AdditionalPrizeInput {
  title: string;
  description?: string;
  image_url?: string;
}

export interface CreateRafflePayload {
  title: string;
  subtitle?: string;
  description?: string;
  ticket_price: number;
  total_tickets: number;
  banner_url?: string;
  draws_at?: string;
  status?: "active" | "draft" | "closed";
  min_tickets?: number;
  max_tickets?: number;
  prizes?: AdditionalPrizeInput[];
}

export type UpdateRafflePayload = Partial<CreateRafflePayload>;

export interface OrderReceipt {
  id?: number;
  receipt_code: string;
  raffle_id: number;
  raffle_title?: string;
  buyer_name: string;
  buyer_email: string;
  buyer_phone?: string | null;
  ticket_codes: string[];
  total_amount: number;
  payment_status: PaymentStatus;
  created_at: string;
}

export interface AuthUser {
  id: number;
  name?: string;
  email: string;
  role: "admin" | "user" | string;
}

export interface LoginResponse {
  token: string;
  user?: AuthUser;
}

export interface AdminDashboardStats {
  active_raffles?: number;
  total_orders?: number;
  assigned_tickets?: number;
  total_revenue?: number;
  [key: string]: unknown;
}
