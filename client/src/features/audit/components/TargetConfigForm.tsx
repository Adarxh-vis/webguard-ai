import { useState } from "react";
import { AlertTriangle, Globe, Play, ShieldCheck, Zap } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { cn } from "@/lib/utils/cn";
import { normalizeUrl, urlSchema, validateAuthTarget } from "@/lib/utils/validators";
import type { AuditMode } from "../types";

interface TargetConfigFormProps {
  onSubmit: (targetUrl: string, mode: AuditMode) => void;
  loading?: boolean;
}

export function TargetConfigForm({ onSubmit, loading = false }: TargetConfigFormProps) {
  const [url, setUrl] = useState("");
  const [mode, setMode] = useState<AuditMode>("standard");
  const [authorized, setAuthorized] = useState(true);
  const [errors, setErrors] = useState<{
    url?: string;
    authorized?: string;
    target?: string;
  }>({});

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: typeof errors = {};

    const trimmed = url.trim();
    if (!trimmed) {
      nextErrors.url = "Please enter a target URL";
    } else {
      const normalized = normalizeUrl(trimmed);
      const parsed = urlSchema.safeParse(normalized);
      if (!parsed.success) {
        nextErrors.url = parsed.error.issues[0]?.message ?? "Invalid URL";
      } else {
        const authCheck = validateAuthTarget(normalized);
        if (!authCheck.valid) {
          nextErrors.target = authCheck.reason ?? "Target not permitted";
        }
      }
    }

    if (!authorized) {
      nextErrors.authorized = "You must confirm authorization to scan this target";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    onSubmit(normalizeUrl(trimmed), mode);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Target Configuration</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <div className="space-y-2">
            <label htmlFor="target-url" className="text-sm font-medium">
              Target URL
            </label>
            <Input
              id="target-url"
              type="text"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                if (errors.url) setErrors((prev) => ({ ...prev, url: undefined }));
                if (errors.target) setErrors((prev) => ({ ...prev, target: undefined }));
              }}
              placeholder="https://your-app.com"
              error={!!errors.url}
              leftIcon={<Globe />}
              inputSize="lg"
              className="font-mono text-sm"
              disabled={loading}
              autoComplete="off"
              spellCheck={false}
            />
            {errors.url && <p className="text-xs text-critical">{errors.url}</p>}
            {errors.target && (
              <p className="text-xs text-critical">{errors.target}</p>
            )}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
                Presets:
              </span>
              <button
                type="button"
                disabled={loading}
                onClick={() => setUrl("https://example.com")}
                className="rounded border border-border bg-muted/60 px-2 py-0.5 text-2xs font-medium text-foreground hover:bg-muted transition-colors"
              >
                Example.com
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => setUrl("https://juice-shop.herokuapp.com")}
                className="rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-2xs font-medium text-amber-300 hover:bg-amber-500/20 transition-colors"
              >
                OWASP Juice Shop
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => setUrl("http://testphp.vulnweb.com")}
                className="rounded border border-red-500/30 bg-red-500/10 px-2 py-0.5 text-2xs font-medium text-red-300 hover:bg-red-500/20 transition-colors"
              >
                VulnWeb Demo
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => setUrl("http://localhost:8000")}
                className="rounded border border-primary/30 bg-primary/10 px-2 py-0.5 text-2xs font-medium text-primary hover:bg-primary/20 transition-colors"
              >
                Local API (8000)
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium">Audit Profile</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <ModeOption
                value="standard"
                current={mode}
                onSelect={setMode}
                icon={ShieldCheck}
                title="Standard"
                description="Passive headers, SSL, cookies, CORS"
                disabled={loading}
              />
              <ModeOption
                value="comprehensive"
                current={mode}
                onSelect={setMode}
                icon={Zap}
                title="Comprehensive"
                description="Standard + canary reflection & crawler"
                disabled={loading}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-start gap-2.5 rounded-md border border-border bg-muted/30 p-3">
              <input
                id="authorized"
                type="checkbox"
                checked={authorized}
                onChange={(e) => {
                  setAuthorized(e.target.checked);
                  if (errors.authorized) {
                    setErrors((prev) => ({ ...prev, authorized: undefined }));
                  }
                }}
                disabled={loading}
                className="mt-0.5 h-4 w-4 rounded border-input text-primary focus:ring-2 focus:ring-ring"
              />
              <label
                htmlFor="authorized"
                className="text-sm text-muted-foreground"
              >
                I confirm I have explicit authorization to scan this target. I
                understand that unauthorized scanning may violate laws and terms
                of service.
              </label>
            </div>
            {errors.authorized && (
              <p className="text-xs text-critical">{errors.authorized}</p>
            )}
          </div>

          <Alert variant="warning">
            <AlertTitle>Responsible use</AlertTitle>
            <AlertDescription>
              Only scan targets you own or have permission to test. Scans are
              logged and may be rate-limited.
            </AlertDescription>
          </Alert>

          <Button
            type="submit"
            variant="hero"
            size="hero"
            className="w-full"
            loading={loading}
            disabled={loading}
            leftIcon={!loading ? <Play /> : undefined}
          >
            Start Audit
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

interface ModeOptionProps {
  value: AuditMode;
  current: AuditMode;
  onSelect: (mode: AuditMode) => void;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  disabled?: boolean;
}

function ModeOption({
  value,
  current,
  onSelect,
  icon: Icon,
  title,
  description,
  disabled,
}: ModeOptionProps) {
  const active = current === value;

  return (
    <button
      type="button"
      onClick={() => onSelect(value)}
      disabled={disabled}
      className={cn(
        "flex flex-col gap-1.5 rounded-md border p-3 text-left transition-all",
        "disabled:cursor-not-allowed disabled:opacity-50",
        active
          ? "border-primary bg-primary/5 shadow-sm"
          : "border-border bg-background hover:border-primary/40",
      )}
    >
      <div className="flex items-center gap-2">
        <Icon
          className={cn(
            "h-4 w-4",
            active ? "text-primary" : "text-muted-foreground",
          )}
        />
        <span className="text-sm font-semibold">{title}</span>
      </div>
      <p className="text-xs text-muted-foreground">{description}</p>
    </button>
  );
}