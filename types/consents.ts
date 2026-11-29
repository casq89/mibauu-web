export type ConsentOption = {
  id: number;
  name: string;
  description: string;
  enable: boolean;
};

export type Consent = {
  id: number;
  device_id: string;
  consent_options: ConsentOption[];
  created_at: string;
  updated_at: string;
};
