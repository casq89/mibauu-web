export type OrderStatus = 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';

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
};
