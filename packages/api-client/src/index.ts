import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";
import type { ApiEnvelope } from "@blynta/types";

export * from "./projects";

export type BackendEnvelope<T> = ApiEnvelope<T>;

function backendFailure(data: unknown) {
  if (
    !data ||
    typeof data !== "object" ||
    !("success" in data) ||
    data.success !== false
  )
    return undefined;
  const error = "error" in data ? data.error : undefined;
  if (!error || typeof error !== "object") return undefined;
  return {
    message:
      "message" in error && typeof error.message === "string"
        ? error.message
        : "Request failed",
    code:
      "code" in error && typeof error.code === "string"
        ? error.code
        : "UNKNOWN",
    retryAfter:
      "retryAfter" in error ? validRetryAfter(error.retryAfter) : undefined,
    requestId:
      "requestId" in error && typeof error.requestId === "string"
        ? error.requestId
        : undefined,
  };
}

function validRetryAfter(value: unknown) {
  const seconds =
    typeof value === "string" && /^\d+$/.test(value) ? Number(value) : value;
  return typeof seconds === "number" &&
    Number.isSafeInteger(seconds) &&
    seconds > 0
    ? seconds
    : undefined;
}

export class ApiError extends Error {
  public readonly code: string;
  public readonly status?: number;
  readonly retryAfter?: number;
  readonly requestId?: string;
  constructor(
    message: string,
    code: string,
    status?: number,
    metadata?: { retryAfter?: number; requestId?: string },
  ) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.retryAfter = metadata?.retryAfter;
    this.requestId = metadata?.requestId;
  }
}

export function createApiClient(
  baseURL: string | undefined,
  resolveToken: () => Promise<string | undefined>,
  session?: {
    onExpired: () => void;
    isBlocked: () => boolean;
    requiresAuthentication?: (config: InternalAxiosRequestConfig) => boolean;
  },
) {
  const client = axios.create({ baseURL, timeout: 30000 });
  let pending: Promise<string | undefined> | undefined;
  const token = () => {
    pending ??= resolveToken().finally(() => {
      pending = undefined;
    });
    return pending;
  };
  const requiresAuthentication = (config: InternalAxiosRequestConfig) =>
    session?.requiresAuthentication?.(config) ?? true;
  client.interceptors.request.use(async (config) => {
    if (!requiresAuthentication(config)) return config;
    if (session?.isBlocked())
      throw new ApiError(
        "Sign in again to continue using Blynta.",
        "SESSION_EXPIRED",
        401,
      );
    const accessToken = await token();
    if (session && !accessToken) {
      session.onExpired();
      throw new ApiError(
        "Sign in again to continue using Blynta.",
        "SESSION_EXPIRED",
        401,
      );
    }
    if (session?.isBlocked())
      throw new ApiError(
        "Sign in again to continue using Blynta.",
        "SESSION_EXPIRED",
        401,
      );
    if (accessToken)
      config.headers.set("Authorization", `Bearer ${accessToken}`);
    else config.headers.delete("Authorization");
    return config;
  });
  let refresh: Promise<string | undefined> | undefined;
  client.interceptors.response.use(
    (response) => {
      const envelope = response.data as ApiEnvelope<unknown>;
      if (envelope && typeof envelope === "object" && "success" in envelope) {
        if (!envelope.success) {
          const parsed = backendFailure(envelope);
          throw new ApiError(
            parsed?.message || "Request failed",
            parsed?.code || "UNKNOWN",
            response.status,
            parsed,
          );
        }
        response.data = envelope.data;
      }
      return response;
    },
    async (error: unknown) => {
      if (error instanceof ApiError) throw error;
      const failure = (
        error && typeof error === "object" ? error : {}
      ) as AxiosError<unknown>;
      const original = failure.config as
        (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
      if (
        failure.response?.status === 401 &&
        original &&
        !original._retry &&
        (!session || requiresAuthentication(original)) &&
        !session?.isBlocked()
      ) {
        original._retry = true;
        // A new Auth.js session read checks revocation and issues a fresh short-lived API token.
        refresh ??= resolveToken().finally(() => {
          refresh = undefined;
        });
        const renewed = await refresh;
        if (renewed && !session?.isBlocked()) return client.request(original);
      }
      if (
        failure.response?.status === 401 &&
        original &&
        requiresAuthentication(original)
      )
        session?.onExpired();
      const envelope = backendFailure(failure.response?.data);
      const message = envelope?.message || failure.message || "Network error";
      const status = failure.response?.status;
      const code =
        envelope?.code ||
        (status === 429
          ? "RATE_LIMIT_EXCEEDED"
          : failure.response
            ? "HTTP_ERROR"
            : "NETWORK");
      const requestId = failure.response?.headers["x-request-id"];
      throw new ApiError(message, code, status, {
        retryAfter:
          envelope?.retryAfter ??
          validRetryAfter(failure.response?.headers["retry-after"]),
        requestId:
          envelope?.requestId ??
          (typeof requestId === "string" ? requestId : undefined),
      });
    },
  );
  return client;
}
