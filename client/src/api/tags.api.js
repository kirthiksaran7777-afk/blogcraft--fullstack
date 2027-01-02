import { apiFetch } from "./client";

export const tagsApi = {
  list: () => apiFetch("/tags"),
  create: (name) => apiFetch("/tags", { method: "POST", body: { name } }),
  update: (id, name) =>
    apiFetch(`/tags/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: { name },
    }),
  remove: (id) =>
    apiFetch(`/tags/${encodeURIComponent(id)}`, { method: "DELETE" }),
};
