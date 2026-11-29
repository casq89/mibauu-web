export type Offer = {
  id: number;
  name: string;
  description: string;
  image: string | null;
  price: number;
  enable: boolean;
};

/** Create/edit form values. Number inputs hold '' while empty. */
export type OfferFormValues = {
  name: string;
  description: string;
  price: number | '';
  enable: boolean;
  image: File | null;
};
