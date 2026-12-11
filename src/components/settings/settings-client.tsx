"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";

export interface DefaultQuotas {
  databaseQuotaMb: number;
  storageQuotaMb: number;
  maxUploadFileMb: number;
  reservationTtlSeconds: number;
}

export function SettingsClient({
  userName,
  userEmail,
  userRole,
  workspaceName,
  deploymentMode,
  allowPublicRegistration,
  initialDefaults,
}: {
  userName: string;
  userEmail: string;
  userRole: "PLATFORM_OWNER" | "DEVELOPER";
  workspaceName: string;
  deploymentMode: string;
  allowPublicRegistration: boolean;
  initialDefaults: DefaultQuotas;
}) {
  const router = useRouter();
  const [name, setName] = useState(userName);
  const [wsName, setWsName] = useState(workspaceName);
  const [regEnabled, setRegEnabled] = useState(allowPublicRegistration);
  const [values, setValues] = useState(initialDefaults);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const [saving, setSaving] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [status, setStatus] = useState<{ tone: "success" | "danger"; text: string } | null>(null);

  async function handleSaveGeneral(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      const [accRes, setRes] = await Promise.all([
        fetch("/api/account", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name }),
        }),
        fetch("/api/admin/settings", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            workspaceName: wsName,
            ...(userRole === "PLATFORM_OWNER"
              ? {
                  ...values,
                  allowPublicRegistration: regEnabled,
                }
              : {}),
          }),
        }),
      ]);

      if (accRes.ok && setRes.ok) {
        setStatus({ tone: "success", text: "Settings saved." });
        router.refresh();
      } else {
        setStatus({ tone: "danger", text: "Failed to save some settings." });
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setSavingPw(true);
    setStatus(null);
    try {
      const res = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (res.ok) {
        setCurrentPassword("");
        setNewPassword("");
        setStatus({ tone: "success", text: "Password updated." });
      } else {
        setStatus({ tone: "danger", text: data.error || "Password update failed." });
      }
    } finally {
      setSavingPw(false);
    }
  }

  return (
    <div className="space-y-6">
      {status && <Alert tone={status.tone}>{status.text}</Alert>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Account & Workspace"
            description="Manage your profile and active workspace."
            action={<Badge tone="accent">{deploymentMode}</Badge>}
          />
          <CardBody>
            <form onSubmit={handleSaveGeneral} className="space-y-4">
              <Input label="Email" value={userEmail} disabled />
              <Input
                label="Full Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <Input
                label="Workspace Name"
                value={wsName}
                onChange={(e) => setWsName(e.target.value)}
                required
              />

              {userRole === "PLATFORM_OWNER" && (
                <>
                  <div className="border-t border-[var(--border-subtle)] pt-4 space-y-3">
                    <h3 className="text-xs font-semibold text-[var(--text-primary)]">
                      Instance Administration (Platform Owner)
                    </h3>
                    <label className="flex items-start gap-2.5 rounded-md border border-[var(--border-subtle)] p-3 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={regEnabled}
                        onChange={(e) => setRegEnabled(e.target.checked)}
                        className="mt-0.5"
                      />
                      <div>
                        <span className="font-medium text-[var(--text-primary)]">
                          Allow public developer registration
                        </span>
                        <p className="mt-0.5 text-[var(--text-muted)]">
                          Controls whether new users can sign up at /register.
                        </p>
                      </div>
                    </label>
                    <Input
                      label="Default Database Quota (MB)"
                      type="number"
                      min={50}
                      max={102400}
                      value={values.databaseQuotaMb}
                      onChange={(e) =>
                        setValues((v) => ({
                          ...v,
                          databaseQuotaMb: Number(e.target.value) || 500,
                        }))
                      }
                    />
                    <Input
                      label="Default File Storage Quota (MB)"
                      type="number"
                      min={50}
                      max={102400}
                      value={values.storageQuotaMb}
                      onChange={(e) =>
                        setValues((v) => ({
                          ...v,
                          storageQuotaMb: Number(e.target.value) || 500,
                        }))
                      }
                    />
                  </div>
                </>
              )}

              <Button type="submit" variant="primary" loading={saving}>
                Save Changes
              </Button>
            </form>
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Security & Password"
            description="Update your Argon2id password."
          />
          <CardBody>
            <form onSubmit={handleChangePassword} className="space-y-4">
              <Input
                label="Current Password"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
              <Input
                label="New Password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                helperText="Minimum 12 characters."
                required
              />
              <Button type="submit" variant="secondary" loading={savingPw}>
                Update Password
              </Button>
            </form>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
