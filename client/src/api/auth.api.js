import { apiFetch } from "./client";

export const authApi = {
  me: () => apiFetch("/auth/me"),
  register: (payload) =>
    apiFetch("/auth/register", { method: "POST", body: payload }),
  login: (payload) =>
    apiFetch("/auth/login", { method: "POST", body: payload }),
  logout: () => apiFetch("/auth/logout", { method: "POST" }),
};
