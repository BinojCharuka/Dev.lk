export interface ImageHubConfig {
  projectId: string;
  apiKey: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}

export type FilterOperator =
  | "eq"
  | "neq"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "ilike"
  | "is";

export interface DbFilter {
  column: string;
  op: FilterOperator;
  value: string | number | boolean | null;
}

export interface MediaFile {
  id: string;
  publicId: string;
  filename: string;
  resourceType: "IMAGE" | "VIDEO" | "RAW";
  format: string;
  mimeType: string;
  bytes: number;
  width: number | null;
  height: number | null;
  duration: number | null;
  url: string;
  createdAt: string;
}

export interface StorageUsage {
  quotaBytes: number;
  usedBytes: number;
  reservedBytes: number;
  availableBytes: number;
  assetCount: number;
  imageCount: number;
  videoCount: number;
}

export class ImageHubError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.name = "ImageHubError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

class QueryBuilder<T = Record<string, unknown>> {
  private readonly client: ImageHubClient;
  private readonly table: string;
  private selectedColumns?: string[];
  private filters: DbFilter[] = [];
  private orderByClause?: { column: string; direction: "asc" | "desc" };
  private limitVal = 50;
  private offsetVal = 0;

  constructor(client: ImageHubClient, table: string) {
    this.client = client;
    this.table = table;
  }

  async select(columns = "*"): Promise<{ data: T[]; count: number }> {
    if (columns !== "*") {
      this.selectedColumns = columns
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean);
    }
    return this.executeSelect();
  }

  where(column: string, op: FilterOperator, value: string | number | boolean | null) {
    this.filters.push({ column, op, value });
    return this;
  }

  eq(column: string, value: string | number | boolean | null) {
    return this.where(column, "eq", value);
  }

  neq(column: string, value: string | number | boolean | null) {
    return this.where(column, "neq", value);
  }

  gt(column: string, value: string | number) {
    return this.where(column, "gt", value);
  }

  gte(column: string, value: string | number) {
    return this.where(column, "gte", value);
  }

  lt(column: string, value: string | number) {
    return this.where(column, "lt", value);
  }

  lte(column: string, value: string | number) {
    return this.where(column, "lte", value);
  }

  ilike(column: string, pattern: string) {
    return this.where(column, "ilike", pattern);
  }

  order(column: string, direction: "asc" | "desc" = "asc") {
    this.orderByClause = { column, direction };
    return this;
  }

  limit(count: number) {
    this.limitVal = count;
    return this;
  }

  offset(count: number) {
    this.offsetVal = count;
    return this;
  }

  async executeSelect(): Promise<{ data: T[]; count: number }> {
    return this.client.request<{ data: T[]; count: number }>(
      "/api/v1/database/query",
      {
        method: "POST",
        body: JSON.stringify({
          table: this.table,
          columns: this.selectedColumns,
          filters: this.filters,
          orderBy: this.orderByClause,
          limit: this.limitVal,
          offset: this.offsetVal,
        }),
      }
    );
  }

  async insert(
    recordOrRecords: Record<string, unknown> | Array<Record<string, unknown>>
  ): Promise<{ data: T[]; count: number }> {
    const records = Array.isArray(recordOrRecords)
      ? recordOrRecords
      : [recordOrRecords];
    return this.client.request<{ data: T[]; count: number }>(
      "/api/v1/database/insert",
      {
        method: "POST",
        body: JSON.stringify({
          table: this.table,
          records,
        }),
      }
    );
  }

  async update(
    values: Record<string, unknown>
  ): Promise<{ data: T[]; count: number }> {
    return this.client.request<{ data: T[]; count: number }>(
      "/api/v1/database/update",
      {
        method: "POST",
        body: JSON.stringify({
          table: this.table,
          values,
          filters: this.filters,
        }),
      }
    );
  }

  async delete(): Promise<{ data: T[]; count: number }> {
    return this.client.request<{ data: T[]; count: number }>(
      "/api/v1/database/delete",
      {
        method: "POST",
        body: JSON.stringify({
          table: this.table,
          filters: this.filters,
        }),
      }
    );
  }
}

export class ImageHubClient {
  private readonly projectId: string;
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(config: ImageHubConfig) {
    if (!config.projectId || !config.apiKey) {
      throw new Error("ImageHub requires both projectId and apiKey.");
    }
    if (typeof window !== "undefined") {
      throw new Error(
        "Security error: @imagehub/sdk with a secret apiKey must only be used server-side. Use signed direct-upload tokens for browser uploads."
      );
    }

    this.projectId = config.projectId;
    this.apiKey = config.apiKey;
    this.baseUrl = (config.baseUrl || "http://localhost:3000").replace(/\/+$/, "");
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${this.apiKey}`);
    headers.set("x-imagehub-project-id", this.projectId);
    if (!(init.body instanceof FormData) && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    const res = await this.fetchImpl(`${this.baseUrl}${path}`, {
      ...init,
      headers,
    });

    const payload = (await res.json().catch(() => ({}))) as {
      error?: string;
      code?: string;
      details?: unknown;
    };

    if (!res.ok) {
      throw new ImageHubError(
        payload.error || `Request failed with status ${res.status}`,
        res.status,
        payload.code,
        payload.details
      );
    }

    return payload as T;
  }

  database = {
    from: <T = Record<string, unknown>>(table: string) =>
      new QueryBuilder<T>(this, table),
  };

  storage = {
    upload: async (file: File | Blob, filename?: string): Promise<{ file: MediaFile }> => {
      const formData = new FormData();
      if (file instanceof File) {
        formData.append("file", file);
      } else {
        formData.append("file", file, filename || "upload.bin");
      }
      return this.request<{ file: MediaFile }>("/api/v1/storage/upload", {
        method: "POST",
        body: formData,
      });
    },

    initDirectUpload: async (params: {
      filename: string;
      mimeType: string;
      expectedBytes: number;
      resourceType?: "image" | "video";
    }) => {
      return this.request<{
        reservationId: string;
        upload: {
          uploadUrl: string;
          apiKey: string;
          cloudName: string;
          timestamp: number;
          signature: string;
          folder: string;
          publicId: string;
          resourceType: "image" | "video";
        };
      }>("/api/v1/storage/direct-upload/init", {
        method: "POST",
        body: JSON.stringify(params),
      });
    },

    completeDirectUpload: async (params: {
      reservationId: string;
      publicId: string;
      resourceType: "image" | "video";
      filename?: string;
    }) => {
      return this.request<{ file: MediaFile }>(
        "/api/v1/storage/direct-upload/complete",
        {
          method: "POST",
          body: JSON.stringify(params),
        }
      );
    },

    list: async (params?: {
      limit?: number;
      offset?: number;
      resourceType?: "IMAGE" | "VIDEO" | "RAW";
    }) => {
      const qs = new URLSearchParams();
      if (params?.limit) qs.set("limit", String(params.limit));
      if (params?.offset) qs.set("offset", String(params.offset));
      if (params?.resourceType) qs.set("resourceType", params.resourceType);
      const query = qs.toString() ? `?${qs.toString()}` : "";
      return this.request<{
        files: MediaFile[];
        total: number;
        limit: number;
        offset: number;
      }>(`/api/v1/storage/files${query}`, { method: "GET" });
    },

    get: async (fileId: string) => {
      return this.request<{ file: MediaFile }>(`/api/v1/storage/files/${fileId}`, {
        method: "GET",
      });
    },

    delete: async (fileId: string) => {
      return this.request<{ ok: boolean; id: string }>(
        `/api/v1/storage/files/${fileId}`,
        { method: "DELETE" }
      );
    },

    usage: async () => {
      return this.request<StorageUsage>("/api/v1/storage/usage", {
        method: "GET",
      });
    },
  };

  project = {
    info: async () => {
      return this.request<{ project: Record<string, unknown> }>(
        "/api/v1/project/info",
        { method: "GET" }
      );
    },
    usage: async () => {
      return this.request<Record<string, unknown>>("/api/v1/project/usage", {
        method: "GET",
      });
    },
  };
}

export function createImageHub(config: ImageHubConfig): ImageHubClient {
  return new ImageHubClient(config);
}
