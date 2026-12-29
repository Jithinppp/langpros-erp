import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  type MutableRefObject,
  type ReactNode,
} from "react";
import { useFocusEffect } from "expo-router";

export type RefreshHandler = () => Promise<void> | void;

type RefreshContextValue = {
  handlerRef: MutableRefObject<RefreshHandler | null>;
  register: (handler: RefreshHandler) => () => void;
  runRefresh: () => Promise<void>;
};

export const RefreshContext = createContext<RefreshContextValue | null>(null);

export function RefreshProvider({ children }: { children: ReactNode }) {
  const handlerRef = useRef<RefreshHandler | null>(null);

  const register = useCallback((handler: RefreshHandler) => {
    handlerRef.current = handler;
    return () => {
      if (handlerRef.current === handler) {
        handlerRef.current = null;
      }
    };
  }, []);

  const runRefresh = useCallback(async () => {
    const handler = handlerRef.current;
    if (handler) await handler();
  }, []);

  const value = useMemo<RefreshContextValue>(
    () => ({ handlerRef, register, runRefresh }),
    [register, runRefresh],
  );

  return (
    <RefreshContext.Provider value={value}>
      {children}
    </RefreshContext.Provider>
  );
}

// Registers the current screen's reload function while it is focused, so a
// pull anywhere in the screen refreshes that screen's data.
export function useRefreshHandler(handler: RefreshHandler): void {
  const ctx = useContext(RefreshContext);
  useFocusEffect(
    useCallback(() => {
      if (!ctx) return undefined;
      return ctx.register(handler);
    }, [ctx, handler]),
  );
}
