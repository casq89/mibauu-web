'use client';

import React from 'react';
import { SessionUser } from '@/types/users';

type CurrentUserContextValue = {
  user: SessionUser | null;
  setUser: (user: SessionUser) => void;
};

const CurrentUserContext = React.createContext<CurrentUserContextValue>({
  user: null,
  setUser: () => undefined,
});

/** Provided by the dashboard layout once the session was verified. */
export const CurrentUserProvider = CurrentUserContext.Provider;

/** The logged-in user (null outside the dashboard or before the session is verified). */
export const useCurrentUser = () => React.useContext(CurrentUserContext).user;

/** Updates the logged-in user shown in the UI (e.g. after editing your own account). */
export const useSetCurrentUser = () => React.useContext(CurrentUserContext).setUser;

export const isAdmin = (user: SessionUser | null) => user?.role === 'admin';
