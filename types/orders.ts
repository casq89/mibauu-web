export type OrderStatus =
  | 'awaiting_payment'
  | 'pending'
  | 'confirmed'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type OrderItem = {
  id: number;
  /** null when the product was deleted after the purchase. */
  product_id: number | null;
  /** Copied at purchase time. */
  product_name: string;
  original_price: number;
  /** Price paid per unit (promotion discount already applied). */
  unit_price: number;
  quantity: number;
  subtotal: number;
};

/** CREATED: link made, nothing paid yet; EXPIRED: abandoned; the rest are Wompi's. */
export type PaymentStatus =
  | 'CREATED'
  | 'PENDING'
  | 'APPROVED'
  | 'DECLINED'
  | 'VOIDED'
  | 'ERROR'
  | 'EXPIRED';

/** One Wompi checkout link of an order (a retry after a decline adds another). */
export type OrderPayment = {
  id: number;
  /** Wompi environment: 'test' (sandbox, no real money) or 'prod'. */
  environment: 'test' | 'prod';
  reference: string;
  status: PaymentStatus;
  amount_in_cents: number;
  transaction_id: string | null;
  /** CARD, PSE, NEQUI, BANCOLOMBIA_TRANSFER... */
  payment_method_type: string | null;
  status_message: string | null;
  expires_at: string;
  created_at: string;
  updated_at: string;
};

export type Order = {
  id: number;
  device_id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  notes: string;
  status: OrderStatus;
  total: number;
  created_at: string;
  updated_at: string;
  items: OrderItem[];
  /** Oldest first; empty for orders placed before payments existed. */
  payments: OrderPayment[];
};
