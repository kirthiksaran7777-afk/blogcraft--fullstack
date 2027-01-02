export class ApiError extends Error {
  constructor(status, code, message, details = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiFetch(path, options = {}) {
  const { body, headers, signal, ...rest } = options;

  const response = await fetch(`/api${path}`, {
    ...rest,
    signal,
    credentials: "include",
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  let data = null;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    data = await response.json();
  }

  if (!response.ok) {
    const err = data?.error || {};
    throw new ApiError(
      response.status,
      err.code || "REQUEST_FAILED",
      err.message || `Request failed with status ${response.status}`,
      Array.isArray(err.details) ? err.details : []
    );
  }

  return data;
}

export function fieldErrorsFromApiError(error) {
  const map = {};
  if (error instanceof ApiError && Array.isArray(error.details)) {
    for (const item of error.details) {
      if (item?.field && item?.message && !map[item.field]) {
        map[item.field] = item.message;
      }
    }
  }
  return map;
}
