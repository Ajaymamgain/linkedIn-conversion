import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

const DeveloperViewContext = createContext(false);

function readDevFlag(): boolean {
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).get('dev') === '1';
}

export function DeveloperViewProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(readDevFlag);

  useEffect(() => {
    const sync = () => setEnabled(readDevFlag());
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);

  return (
    <DeveloperViewContext.Provider value={enabled}>{children}</DeveloperViewContext.Provider>
  );
}

export function useDeveloperView(): boolean {
  return useContext(DeveloperViewContext);
}
