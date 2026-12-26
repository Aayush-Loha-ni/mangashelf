import { createContext, useContext } from 'react';

export interface AppActions {
  openSearch: () => void;
  openConnect: () => void;
}

export const AppActionsContext = createContext<AppActions>({
  openSearch: () => undefined,
  openConnect: () => undefined,
});

export function useAppActions(): AppActions {
  return useContext(AppActionsContext);
}
