import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "../../api.js";

// Customer sign-in state (Google / Apple). Separate from the owner login.
const Ctx = createContext(null);

export function CustomerAuthProvider({ children }) {
  const [customer, setCustomer] = useState(undefined); // undefined = checking
  const [config, setConfig] = useState(null);

  const refresh = useCallback(
    () => api("/customer/me/").then(setCustomer).catch(() => setCustomer(null)),
    []
  );

  useEffect(() => {
    // config also sets the CSRF cookie that signed-in requests need
    api("/customer/auth/config/")
      .then(setConfig)
      .catch(() => setConfig({}))
      .finally(refresh);
  }, [refresh]);

  const signOut = async () => {
    await api("/customer/auth/logout/", { method: "POST" }).catch(() => {});
    setCustomer(null);
  };

  return <Ctx.Provider value={{ customer, setCustomer, config, refresh, signOut }}>{children}</Ctx.Provider>;
}

export const useCustomer = () => useContext(Ctx);
