export type UserRole = 'admin' | 'staff';

/** The logged-in user (from login and GET /api/auth/me). */
export type SessionUser = {
  id: number;
  email: string;
  name: string;
  role: UserRole;
};

/** A dashboard user, as listed by GET /api/users. */
export type User = SessionUser & {
  enable: boolean;
  created_at: string;
  updated_at: string;
};

export type UserFormValues = {
  name: string;
  email: string;
  /** Required on create; empty on edit keeps the current password. */
  password: string;
  enable: boolean;
};
