import { createContext, useContext } from "react";
import type { Session } from "..";

type SignedInState = {
  session: Session;
  onSessionChange: (session: Session | null) => void;
  onSignOut: () => void;
  signingOut: boolean;
  signOutError: string;
};

export const SessionContext = createContext<SignedInState | null>(null);

export function useSession() {
  const state = useContext(SessionContext);
  if (!state) throw new Error("A signed-in session is required");
  return state;
}
