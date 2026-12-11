import { z } from "zod";

export const SQL_IDENTIFIER_REGEX = /^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/;

export function isValidSqlIdentifier(name: string): boolean {
  return SQL_IDENTIFIER_REGEX.test(name);
}

export const loginSchema = z.object({
  email: z.string().email("Enter a valid email address.").trim().toLowerCase(),
  password: z.string().min(1, "Password is required."),
});

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(80, "Name must be 80 characters or less."),
  email: z.string().email("Enter a valid email address.").trim().toLowerCase(),
  password: z
    .string()
    .min(12, "Password must be at least 12 characters.")
    .max(128, "Password must be 128 characters or less."),
  workspaceName: z
    .string()
    .trim()
    .min(2, "Workspace name must be at least 2 characters.")
    .max(64)
    .optional(),
});

export const setupSchema = z.object({
  name: z.string().trim().min(2, "Owner name is required.").max(80),
  email: z.string().email("Enter a valid email address.").trim().toLowerCase(),
  password: z
    .string()
    .min(12, "Password must be at least 12 characters.")
    .max(128),
  instanceName: z.string().trim().min(2).max(64).default("ImageHub"),
  allowPublicRegistration: z.boolean().default(false),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email("Enter a valid email address.").trim().toLowerCase(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(16, "Invalid reset token."),
  password: z
    .string()
    .min(12, "Password must be at least 12 characters.")
    .max(128),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required."),
  newPassword: z
    .string()
    .min(12, "New password must be at least 12 characters.")
    .max(128),
});

export const neonIntegrationSchema = z.object({
  integrationName: z
    .string()
    .trim()
    .min(2, "Integration name is required.")
    .max(64),
  apiKey: z.string().trim().min(10, "Enter a valid Neon API key."),
  organizationId: z.string().trim().optional(),
  defaultRegion: z.string().trim().default("aws-us-east-1"),
});

export const cloudinaryIntegrationSchema = z.object({
  integrationName: z
    .string()
    .trim()
    .min(2, "Integration name is required.")
    .max(64),
  cloudName: z.string().trim().min(2, "Cloud name is required."),
  apiKey: z.string().trim().min(4, "API key is required."),
  apiSecret: z.string().trim().min(6, "API secret is required."),
  rootFolder: z.string().trim().min(1).max(64).default("imagehub"),
});

export const createProjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Project name must be at least 2 characters.")
    .max(64, "Project name must be 64 characters or less."),
  description: z
    .string()
    .trim()
    .max(300, "Description must be 300 characters or less.")
    .optional()
    .default(""),
  neonIntegrationId: z.string().uuid().optional(),
  cloudinaryIntegrationId: z.string().uuid().optional(),
  region: z.string().trim().min(2).default("aws-us-east-1"),
  databaseQuotaMb: z
    .number()
    .int()
    .min(50, "Minimum database allocation is 50 MB.")
    .max(102400, "Maximum logical database allocation is 100 GB.")
    .default(500),
  storageQuotaMb: z
    .number()
    .int()
    .min(50, "Minimum file storage allocation is 50 MB.")
    .max(102400, "Maximum logical storage allocation is 100 GB.")
    .default(500),
});

export const updateProjectSchema = z.object({
  name: z.string().trim().min(2).max(64).optional(),
  description: z.string().trim().max(300).optional(),
  status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
  databaseQuotaMb: z.number().int().min(50).max(102400).optional(),
  storageQuotaMb: z.number().int().min(50).max(102400).optional(),
});

export const createApiKeySchema = z.object({
  name: z.string().trim().min(2, "Key name is required.").max(64),
  permissions: z
    .array(z.enum(["db:read", "db:write", "storage:read", "storage:write"]))
    .min(1, "Select at least one permission.")
    .default(["db:read", "db:write", "storage:read", "storage:write"]),
});

export const filterOperatorSchema = z.enum([
  "eq",
  "neq",
  "gt",
  "gte",
  "lt",
  "lte",
  "ilike",
  "is",
]);

export const dbFilterSchema = z.object({
  column: z.string().regex(SQL_IDENTIFIER_REGEX, "Invalid column name."),
  op: filterOperatorSchema.default("eq"),
  value: z.union([z.string(), z.number(), z.boolean(), z.null()]),
});

export const dbQuerySchema = z.object({
  table: z.string().regex(SQL_IDENTIFIER_REGEX, "Invalid table name."),
  columns: z
    .array(z.string().regex(SQL_IDENTIFIER_REGEX, "Invalid column name."))
    .min(1)
    .optional(),
  filters: z.array(dbFilterSchema).max(20).optional().default([]),
  orderBy: z
    .object({
      column: z.string().regex(SQL_IDENTIFIER_REGEX, "Invalid orderBy column."),
      direction: z.enum(["asc", "desc"]).default("asc"),
    })
    .optional(),
  limit: z.number().int().min(1).max(1000).default(50),
  offset: z.number().int().min(0).default(0),
});

export const dbInsertSchema = z.object({
  table: z.string().regex(SQL_IDENTIFIER_REGEX, "Invalid table name."),
  records: z
    .array(z.record(z.string().regex(SQL_IDENTIFIER_REGEX), z.unknown()))
    .min(1, "Provide at least one record.")
    .max(100, "Maximum 100 records per insert."),
  returning: z
    .array(z.string().regex(SQL_IDENTIFIER_REGEX))
    .optional(),
});

export const dbUpdateSchema = z.object({
  table: z.string().regex(SQL_IDENTIFIER_REGEX, "Invalid table name."),
  values: z
    .record(z.string().regex(SQL_IDENTIFIER_REGEX), z.unknown())
    .refine((v) => Object.keys(v).length > 0, "At least one field to update is required."),
  filters: z
    .array(dbFilterSchema)
    .min(1, "At least one filter is required for update."),
  returning: z.array(z.string().regex(SQL_IDENTIFIER_REGEX)).optional(),
});

export const dbDeleteSchema = z.object({
  table: z.string().regex(SQL_IDENTIFIER_REGEX, "Invalid table name."),
  filters: z
    .array(dbFilterSchema)
    .min(1, "At least one filter is required for delete."),
  returning: z.array(z.string().regex(SQL_IDENTIFIER_REGEX)).optional(),
});

export const directUploadInitSchema = z.object({
  filename: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().min(3).max(120),
  expectedBytes: z.number().int().positive().max(100 * 1024 * 1024),
  resourceType: z.enum(["image", "video"]).optional(),
});

export const directUploadCompleteSchema = z.object({
  reservationId: z.string().uuid(),
  publicId: z.string().trim().min(1).max(300),
  resourceType: z.enum(["image", "video"]),
  filename: z.string().trim().min(1).max(255).optional(),
});
