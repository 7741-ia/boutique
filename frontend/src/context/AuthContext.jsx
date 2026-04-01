import { createContext, useContext, useEffect, useState } from "react";
import { api } from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [boot, setBoot] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("getion-token");
    if (!token) {
      setLoading(false);
      return;
    }

    api
      .bootstrap()
      .then((payload) => {
        setUser(payload.user);
        setBoot(payload);
      })
      .catch(() => {
        localStorage.removeItem("getion-token");
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (credentials) => {
    const response = await api.login(credentials);
    localStorage.setItem("getion-token", response.token);
    const payload = await api.bootstrap();
    setUser(payload.user);
    setBoot(payload);
    return response;
  };

  const logout = () => {
    localStorage.removeItem("getion-token");
    setUser(null);
    setBoot(null);
  };

  return <AuthContext.Provider value={{ user, boot, setBoot, loading, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
