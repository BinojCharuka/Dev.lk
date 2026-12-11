# Security Policy

## Reporting a Vulnerability
If you discover a security vulnerability in ImageHub (such as tenant isolation bypass, credential exposure, SQL injection, or authentication bypass), **please do not open a public GitHub issue**.

Report it privately to the repository maintainer with steps to reproduce and impact details.

## Security Architecture Highlights
- Passwords hashed with Argon2id.
- Workspace provider secrets encrypted with AES-256-GCM bound to `workspaceId` as AAD.
- Project API keys stored exclusively as HMAC-SHA256 hashes.
- Strict SQL identifier validation + parameterized queries on `/api/v1/database/*`.
- Magic-byte file signature verification + atomic quota reservations on `/api/v1/storage/*`.
