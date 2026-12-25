import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import NetInfo from "@react-native-community/netinfo";

type NetworkState = {
  online: boolean;
  known: boolean;
};

const NetworkContext = createContext<NetworkState>({ online: true, known: false });

// The app is online-first: no offline queue. When the device loses its
// connection, screens show an offline notice and network actions are limited.
export function NetworkProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<NetworkState>({ online: true, known: false });

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((info) => {
      const online =
        info.isConnected !== false && info.isInternetReachable !== false;
      setState({ online, known: true });
    });
    return () => unsubscribe();
  }, []);

  const value = useMemo(() => state, [state]);
  return <NetworkContext.Provider value={value}>{children}</NetworkContext.Provider>;
}

export function useOnline(): boolean {
  return useContext(NetworkContext).online;
}
