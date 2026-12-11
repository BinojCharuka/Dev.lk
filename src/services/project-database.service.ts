import { Pool } from "pg";
import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/crypto";
import { isValidSqlIdentifier } from "@/lib/validation";

export interface DbFilter {
  column: string;
  op: "eq" | "neq" | "gt" | "gte" | "lt" | "lte" | "ilike" | "is";
  value: string | number | boolean | null;
}

function quoteIdent(ident: string): string {
  if (!isValidSqlIdentifier(ident)) {
    throw new Error(`Invalid SQL identifier: ${ident}`);
  }
  return `"${ident}"`;
}

function buildWhereClause(
  filters: DbFilter[],
  startIndex = 1
): { sql: string; params: unknown[]; nextIndex: number } {
  if (filters.length === 0) {
    return { sql: "", params: [], nextIndex: startIndex };
  }

  const clauses: string[] = [];
  const params: unknown[] = [];
  let idx = startIndex;

  for (const f of filters) {
    const col = quoteIdent(f.column);
    if (f.op === "is") {
      if (f.value === null) {
        clauses.push(`${col} IS NULL`);
      } else {
        clauses.push(`${col} IS NOT NULL`);
      }
      continue;
    }

    const opMap: Record<string, string> = {
      eq: "=",
      neq: "!=",
      gt: ">",
      gte: ">=",
      lt: "<",
      lte: "<=",
      ilike: "ILIKE",
    };

    const sqlOp = opMap[f.op];
    if (!sqlOp) {
      throw new Error(`Unsupported filter operator: ${f.op}`);
    }

    clauses.push(`${col} ${sqlOp} $${idx}`);
    params.push(f.value);
    idx += 1;
  }

  return {
    sql: `WHERE ${clauses.join(" AND ")}`,
    params,
    nextIndex: idx,
  };
}

async function withProjectPool<T>(
  projectId: string,
  fn: (pool: Pool, quotaBytes: bigint, usedBytes: bigint) => Promise<T>
): Promise<T> {
  const db = await prisma.projectDatabase.findUnique({
    where: { projectId },
  });

  if (!db || db.status !== "READY" || !db.encryptedConnectionUri) {
    throw new Error("Project database is not provisioned or ready.");
  }

  const connectionString = decryptSecret(db.encryptedConnectionUri);
  const pool = new Pool({
    connectionString,
    max: 3,
    connectionTimeoutMillis: 6000,
    idleTimeoutMillis: 5000,
    ssl: connectionString.includes("sslmode=require")
      ? { rejectUnauthorized: false }
      : undefined,
  });

  try {
    return await fn(pool, db.quotaBytes, db.usedBytes);
  } finally {
    await pool.end().catch(() => {});
  }
}

export async function executeProjectQuery(params: {
  projectId: string;
  table: string;
  columns?: string[];
  filters: DbFilter[];
  orderBy?: { column: string; direction: "asc" | "desc" };
  limit: number;
  offset: number;
}) {
  return withProjectPool(params.projectId, async (pool) => {
    const tableIdent = quoteIdent(params.table);
    const selectCols =
      params.columns && params.columns.length > 0
        ? params.columns.map(quoteIdent).join(", ")
        : "*";

    const where = buildWhereClause(params.filters, 1);
    const orderClause = params.orderBy
      ? `ORDER BY ${quoteIdent(params.orderBy.column)} ${
          params.orderBy.direction === "desc" ? "DESC" : "ASC"
        }`
      : "";

    const limitIdx = where.nextIndex;
    const offsetIdx = where.nextIndex + 1;

    const sql = `SELECT ${selectCols} FROM ${tableIdent} ${where.sql} ${orderClause} LIMIT $${limitIdx} OFFSET $${offsetIdx}`;
    const values = [...where.params, params.limit, params.offset];

    const result = await pool.query(sql, values);
    return {
      rows: result.rows,
      rowCount: result.rowCount ?? result.rows.length,
    };
  });
}

export async function executeProjectInsert(params: {
  projectId: string;
  table: string;
  records: Array<Record<string, unknown>>;
  returning?: string[];
}) {
  return withProjectPool(params.projectId, async (pool, quotaBytes, usedBytes) => {
    if (usedBytes >= quotaBytes) {
      throw new Error("Project database quota exceeded. Increase allocation before inserting.");
    }

    const tableIdent = quoteIdent(params.table);
    const columns = Object.keys(params.records[0] ?? {});
    if (columns.length === 0) {
      throw new Error("Insert record cannot be empty.");
    }

    const colIdents = columns.map(quoteIdent).join(", ");
    const values: unknown[] = [];
    const valueTuples: string[] = [];
    let paramIdx = 1;

    for (const rec of params.records) {
      const placeholders: string[] = [];
      for (const col of columns) {
        placeholders.push(`$${paramIdx}`);
        values.push(rec[col] ?? null);
        paramIdx += 1;
      }
      valueTuples.push(`(${placeholders.join(", ")})`);
    }

    const returningClause =
      params.returning && params.returning.length > 0
        ? `RETURNING ${params.returning.map(quoteIdent).join(", ")}`
        : "RETURNING *";

    const sql = `INSERT INTO ${tableIdent} (${colIdents}) VALUES ${valueTuples.join(", ")} ${returningClause}`;
    const result = await pool.query(sql, values);

    return {
      rows: result.rows,
      rowCount: result.rowCount ?? result.rows.length,
    };
  });
}

export async function executeProjectUpdate(params: {
  projectId: string;
  table: string;
  values: Record<string, unknown>;
  filters: DbFilter[];
  returning?: string[];
}) {
  return withProjectPool(params.projectId, async (pool) => {
    const tableIdent = quoteIdent(params.table);
    const updateCols = Object.keys(params.values);
    const setClauses: string[] = [];
    const queryParams: unknown[] = [];
    let idx = 1;

    for (const col of updateCols) {
      setClauses.push(`${quoteIdent(col)} = $${idx}`);
      queryParams.push(params.values[col]);
      idx += 1;
    }

    const where = buildWhereClause(params.filters, idx);
    const returningClause =
      params.returning && params.returning.length > 0
        ? `RETURNING ${params.returning.map(quoteIdent).join(", ")}`
        : "RETURNING *";

    const sql = `UPDATE ${tableIdent} SET ${setClauses.join(", ")} ${where.sql} ${returningClause}`;
    const result = await pool.query(sql, [...queryParams, ...where.params]);

    return {
      rows: result.rows,
      rowCount: result.rowCount ?? result.rows.length,
    };
  });
}

export async function executeProjectDelete(params: {
  projectId: string;
  table: string;
  filters: DbFilter[];
  returning?: string[];
}) {
  return withProjectPool(params.projectId, async (pool) => {
    const tableIdent = quoteIdent(params.table);
    const where = buildWhereClause(params.filters, 1);
    const returningClause =
      params.returning && params.returning.length > 0
        ? `RETURNING ${params.returning.map(quoteIdent).join(", ")}`
        : "RETURNING *";

    const sql = `DELETE FROM ${tableIdent} ${where.sql} ${returningClause}`;
    const result = await pool.query(sql, where.params);

    return {
      rows: result.rows,
      rowCount: result.rowCount ?? result.rows.length,
    };
  });
}
