import { createContext, useContext, useEffect, useState } from "react";
import { api } from "../../api.js";

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined = still checking

  useEffect(() => {
    api("/auth/csrf/")
      .then(() => api("/auth/me/"))
      .then(setUser)
      .catch(() => setUser(null));
  }, []);

  const login = async (username, password) => {
    const u = await api("/auth/login/", { method: "POST", body: { username, password } });
    await api("/auth/csrf/"); // login rotates the CSRF token
    setUser(u);
  };
  const logout = async () => {
    await api("/auth/logout/", { method: "POST" }).catch(() => {});
    setUser(null);
  };

  return <AuthCtx.Provider value={{ user, login, logout }}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);
