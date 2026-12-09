export type SportType =
  | "futbol_5"
  | "futbol_7"
  | "futbol_8"
  | "futbol_11"
  | "voley"
  | "basket"
  | "padel"
  | "tenis"
  | "multiusos";

export type SurfaceType =
  | "grass_sintetico"
  | "grass_natural"
  | "losa_cemento"
  | "parquet"
  | "arcilla"
  | "acrilico";

export type BookingStatus =
  | "HOLD"
  | "PENDING_REVIEW"
  | "CONFIRMED"
  | "CANCELLED"
  | "COMPLETED"
  | "NO_SHOW";

export type PaymentMethod = "YAPE" | "PLIN" | "EFECTIVO" | "TRANSFERENCIA";

export type OcrStatus =
  | "PENDING"
  | "MATCH"
  | "MISMATCH"
  | "DUPLICATE"
  | "MANUAL_APPROVED"
  | "REJECTED";

export type MemberRole = "OWNER" | "MANAGER" | "STAFF";

export interface Complex {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  address: string | null;
  district: string | null;
  city: string;
  phone: string | null;
  logo_url: string | null;
  cover_url: string | null;
  yape_number: string | null;
  plin_number: string | null;
  yape_qr_url: string | null;
  open_time: string;
  close_time: string;
  deposit_percentage: number;
  hold_minutes: number;
  block_next_hour?: boolean;
  plan: "PILOTO" | "EMPRENDEDOR" | "BASE" | "COMPLEJO" | "PRO";
  is_active: boolean;
  trial_ends_at?: string | null;
}

export interface ComplexSubscriptionStatus {
  is_blocked: boolean;
  status: string;
  is_trial: boolean;
  expires_at: string | null;
  days_left: number | null;
  reason: string;
}

export interface Court {
  id: string;
  complex_id: string;
  name: string;
  description: string | null;
  sport_type: SportType;
  surface_type: SurfaceType;
  length_m: number | null;
  width_m: number | null;
  capacity_players: number | null;
  has_lighting: boolean;
  is_roofed: boolean;
  sort_order: number;
  is_active: boolean;
}

export interface PriceRule {
  id: string;
  complex_id: string;
  court_id: string | null;
  sport_type: SportType | null;
  name: string;
  days_of_week: number[];
  start_time: string;
  end_time: string;
  price_per_hour: number;
  priority: number;
  is_active: boolean;
}

export interface PublicSlotAvailability {
  complex_id: string;
  court_id: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  status: BookingStatus;
}

export interface Booking {
  id: string;
  complex_id: string;
  court_id: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  customer_name: string;
  customer_phone: string;
  status: BookingStatus;
  total_amount: number;
  deposit_required: number;
  deposit_paid: number;
  balance_due: number;
  balance_method: PaymentMethod | null;
  hold_expires_at: string | null;
  verification_token: string;
  verification_code: string;
  is_verified: boolean;
  verified_at: string | null;
  is_recurring: boolean;
  notes: string | null;
  created_at: string;
}

export interface PaymentVoucher {
  id: string;
  complex_id: string;
  booking_id: string;
  payment_method: PaymentMethod;
  image_url: string;
  extracted_amount: number | null;
  operation_code: string | null;
  ocr_status: OcrStatus;
  created_at: string;
}

export interface VerifiedTicket {
  booking_id: string;
  complex_id: string;
  court_id: string;
  court_name: string;
  sport_type: SportType;
  booking_date: string;
  start_time: string;
  end_time: string;
  customer_name: string;
  status: BookingStatus;
  total_amount: number;
  deposit_required: number;
  deposit_paid: number;
  balance_due: number;
  hold_expires_at: string | null;
  verification_code: string;
  is_verified: boolean;
}
