import { Pool } from "pg";

const NEON_API_BASE = "https://console.neon.tech/api/v2";

export interface NeonCredentials {
  apiKey: string;
  organizationId?: string | null;
}

export interface NeonOrganization {
  id: string;
  name: string;
}

export interface NeonProvisionResult {
  neonProjectId: string;
  neonBranchId: string;
  neonEndpointId: string;
  neonDatabaseName: string;
  neonRoleName: string;
  region: string;
  connectionUri: string;
}

export interface NeonUsageResult {
  logicalBytes: bigint;
  syntheticStorageBytes: bigint | null;
  source: "PROVIDER_API" | "ESTIMATED";
}

export function isNeonConfigured(): boolean {
  return Boolean(process.env.NEON_API_KEY && process.env.NEON_API_KEY.trim().length > 0);
}

function getNeonHeaders(apiKeyOverride?: string): HeadersInit {
  const apiKey = apiKeyOverride?.trim() || process.env.NEON_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("Neon API key is not configured.");
  }
  return {
    Authorization: `Bearer ${apiKey}`,
    Accept: "application/json",
    "Content-Type": "application/json",
  };
}

export async function validateNeonCredentials(apiKey: string): Promise<{
  valid: boolean;
  organizations: NeonOrganization[];
  error?: string;
}> {
  try {
    const res = await fetch(`${NEON_API_BASE}/users/me/organizations`, {
      method: "GET",
      headers: getNeonHeaders(apiKey),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "Invalid Neon API key");
      return {
        valid: false,
        organizations: [],
        error: `Neon validation failed (${res.status}): ${text}`,
      };
    }

    const data = (await res.json()) as {
      organizations?: Array<{ id: string; name?: string }>;
    };

    const orgs = (data.organizations ?? []).map((o) => ({
      id: o.id,
      name: o.name || o.id,
    }));

    return { valid: true, organizations: orgs };
  } catch (err) {
    return {
      valid: false,
      organizations: [],
      error: err instanceof Error ? err.message : "Unable to reach Neon API.",
    };
  }
}

async function resolveNeonOrgId(
  creds?: NeonCredentials
): Promise<string | undefined> {
  if (creds?.organizationId?.trim()) return creds.organizationId.trim();
  if (!creds && process.env.NEON_ORG_ID?.trim()) {
    return process.env.NEON_ORG_ID.trim();
  }

  const validation = await validateNeonCredentials(
    creds?.apiKey || process.env.NEON_API_KEY || ""
  );
  return validation.organizations[0]?.id;
}

export async function createNeonProject(params: {
  name: string;
  region?: string;
  credentials?: NeonCredentials;
}): Promise<NeonProvisionResult> {
  const region =
    params.region || process.env.NEON_DEFAULT_REGION || "aws-us-east-1";
  const orgId = await resolveNeonOrgId(params.credentials);

  const payload: Record<string, unknown> = {
    project: {
      name: params.name,
      region_id: region,
      pg_version: 16,
      ...(orgId ? { org_id: orgId } : {}),
    },
  };

  const res = await fetch(`${NEON_API_BASE}/projects`, {
    method: "POST",
    headers: getNeonHeaders(params.credentials?.apiKey),
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "Unknown Neon API error");
    throw new Error(`Neon provisioning failed (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as {
    project: { id: string; region_id: string };
    branch: { id: string };
    endpoints: Array<{ id: string }>;
    databases: Array<{ name: string; owner_name: string }>;
    roles: Array<{ name: string }>;
    connection_uris: Array<{ connection_uri: string }>;
  };

  const connectionUri = data.connection_uris?.[0]?.connection_uri;
  if (!connectionUri) {
    throw new Error("Neon API did not return a connection URI.");
  }

  return {
    neonProjectId: data.project.id,
    neonBranchId: data.branch.id,
    neonEndpointId: data.endpoints?.[0]?.id ?? "",
    neonDatabaseName: data.databases?.[0]?.name ?? "neondb",
    neonRoleName:
      data.roles?.[0]?.name ?? data.databases?.[0]?.owner_name ?? "neondb_owner",
    region: data.project.region_id ?? region,
    connectionUri,
  };
}

export async function deleteNeonProject(
  neonProjectId: string,
  credentials?: NeonCredentials
): Promise<void> {
  const apiKey = credentials?.apiKey || process.env.NEON_API_KEY;
  if (!apiKey) return;

  const res = await fetch(`${NEON_API_BASE}/projects/${neonProjectId}`, {
    method: "DELETE",
    headers: getNeonHeaders(apiKey),
  });
  if (!res.ok && res.status !== 404) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `Failed to delete Neon project ${neonProjectId} (${res.status}): ${text}`
    );
  }
}

export async function fetchNeonProjectUsage(
  neonProjectId: string,
  credentials?: NeonCredentials
): Promise<NeonUsageResult> {
  const apiKey = credentials?.apiKey || process.env.NEON_API_KEY;
  if (!apiKey) {
    return {
      logicalBytes: BigInt(0),
      syntheticStorageBytes: null,
      source: "ESTIMATED",
    };
  }

  const res = await fetch(`${NEON_API_BASE}/projects/${neonProjectId}`, {
    method: "GET",
    headers: getNeonHeaders(apiKey),
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch Neon project usage (${res.status})`);
  }

  const data = (await res.json()) as {
    project: {
      synthetic_storage_size?: number;
      data_storage_bytes_hour?: number;
    };
  };

  const synthetic = data.project.synthetic_storage_size ?? 0;
  return {
    logicalBytes: BigInt(Math.max(0, Math.round(synthetic))),
    syntheticStorageBytes: BigInt(Math.max(0, Math.round(synthetic))),
    source: "PROVIDER_API",
  };
}

export async function measurePostgresDatabaseSize(
  connectionUri: string
): Promise<{ healthy: boolean; sizeBytes: bigint; latencyMs: number }> {
  const start = Date.now();
  const pool = new Pool({
    connectionString: connectionUri,
    max: 1,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 2000,
    ssl: connectionUri.includes("sslmode=require")
      ? { rejectUnauthorized: false }
      : undefined,
  });

  try {
    const result = await pool.query<{ size_bytes: string }>(
      "SELECT pg_database_size(current_database())::text AS size_bytes"
    );
    const sizeBytes = BigInt(result.rows[0]?.size_bytes ?? "0");
    return {
      healthy: true,
      sizeBytes,
      latencyMs: Date.now() - start,
    };
  } finally {
    await pool.end().catch(() => {});
  }
}
