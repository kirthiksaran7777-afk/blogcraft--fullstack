import { apiFetch } from "./client";

export const postsApi = {
  listPublished: ({ search, tag, page = 1, limit = 12 } = {}, signal) => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (tag) params.set("tag", tag);
    if (page) params.set("page", String(page));
    if (limit) params.set("limit", String(limit));
    return apiFetch(`/posts?${params.toString()}`, { signal });
  },
  listMine: (status) => {
    const suffix = status ? `?status=${encodeURIComponent(status)}` : "";
    return apiFetch(`/posts/me${suffix}`);
  },
  getById: (id) => apiFetch(`/posts/${encodeURIComponent(id)}`),
  create: (payload) =>
    apiFetch("/posts", { method: "POST", body: payload }),
  update: (id, payload) =>
    apiFetch(`/posts/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: payload,
    }),
  publish: (id) =>
    apiFetch(`/posts/${encodeURIComponent(id)}/publish`, { method: "PATCH" }),
  remove: (id) =>
    apiFetch(`/posts/${encodeURIComponent(id)}`, { method: "DELETE" }),
};
