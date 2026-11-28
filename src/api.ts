import { URL } from "url";

export type HevyClientOptions = {
  apiKey: string;
  baseUrl?: string;
  timeoutMs?: number;
};

const DEFAULT_BASE_URL = "https://api.hevyapp.com/v1";
const DEFAULT_TIMEOUT_MS = 15_000;

export class HevyClient {
  private apiKey: string;
  private baseUrl: string;
  private timeoutMs: number;

  constructor(options: HevyClientOptions) {
    this.apiKey = options.apiKey;
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  async get<T>(path: string, query?: Record<string, string | number | boolean | undefined>): Promise<T> {
    const url = new URL(this.baseUrl + path);
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value === undefined) {
          continue;
        }
        url.searchParams.set(key, String(value));
      }
    }

    const response = await fetch(url, {
      method: "GET",
      headers: {
        "api-key": this.apiKey,
        accept: "application/json",
      },
      signal: AbortSignal.timeout(this.timeoutMs),
    });

    const contentType = response.headers.get("content-type") ?? "";
    const isJson = contentType.includes("application/json");
    const rawText = await response.text();
    let body: unknown = rawText;
    if (isJson && rawText.trim().length > 0) {
      try {
        body = JSON.parse(rawText);
      } catch {
        body = rawText;
      }
    }

    if (!response.ok) {
      let message = response.statusText;
      if (body && typeof body === "object") {
        const errorObj = body as { message?: string; error?: string };
        if (errorObj.message) {
          message = String(errorObj.message);
        } else if (errorObj.error) {
          message = String(errorObj.error);
        }
      } else if (typeof body === "string" && body.trim().length > 0) {
        message = body.trim().slice(0, 200);
      }
      throw new Error(`Hevy API error ${response.status}: ${message}`);
    }

    return body as T;
  }
}
