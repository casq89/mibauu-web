export type Product = {
  id: number;
  code: number;
  name: string;
  description: string;
  price: number;
  stock: number;
  category_id: number | null;
  promotion: boolean;
  /** Discount percentage (0-100), applied when `promotion` is true. */
  disccount: number;
  imagen_url: string | null;
  category?: { name: string } | null;
  enable: boolean;
};

/** Create/edit form values. Number inputs hold '' while empty. */
export type ProductFormValues = {
  name: string;
  description: string;
  category_id: string;
  price: number | '';
  stock: number | '';
  code: number | '';
  promotion: boolean;
  disccount: number | '';
  enable: boolean;
  image: File | null;
};
