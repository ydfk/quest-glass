import { createAlova } from "alova";
import adapterFetch from "alova/fetch";
import ReactHook from "alova/react";

const TOKEN_STORAGE_KEY = "questglass:token";

export class ApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, message: string, detail = "") {
    super(message);
    this.status = status;
    this.detail = detail;
  }
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // 忽略隐私模式写入异常
  }
}

export const alovaInstance = createAlova({
  baseURL: "/api",
  statesHook: ReactHook,
  requestAdapter: adapterFetch(),
  cacheFor: null,
  beforeRequest(method) {
    const token = getStoredToken();
    if (token && !method.config.headers.Authorization) {
      method.config.headers.Authorization = `Bearer ${token}`;
    }
  },
  async responded(response) {
    const contentType = response.headers.get("content-type") || "";
    const isJSON = contentType.includes("application/json") || contentType.includes("application/problem+json");
    const data = isJSON ? await response.json().catch(() => null) : await response.text().catch(() => "");

    if (!response.ok) {
      const msg =
        (data && typeof data === "object" && ("detail" in data || "title" in data || "message" in data)
          ? String((data as Record<string, unknown>).detail || (data as Record<string, unknown>).message || (data as Record<string, unknown>).title)
          : "") || `请求失败（${response.status}）`;

      if (response.status === 401) {
        setStoredToken(null);
      }
      throw new ApiError(response.status, msg, msg);
    }

    return data;
  },
});
