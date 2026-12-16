import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { format } from "date-fns";
import {
  AlertTriangle,
  Key,
  KeyRound,
  Plus,
  Trash2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/common/EmptyState";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { CopyButton } from "@/components/common/CopyButton";
import {
  useApiKeys,
  useCreateApiKey,
  useRevokeApiKey,
} from "../hooks/useSettings";
import type { ApiKey } from "@/lib/schemas/auth.schema";

const newKeySchema = z.object({
  name: z.string().min(1, "Name is required").max(64, "Name is too long"),
  expires_in_days: z.coerce.number().int().positive().optional().or(z.literal(0)),
});
type NewKeyForm = z.infer<typeof newKeySchema>;

export function ApiKeysSection() {
  const { data: keys, isLoading } = useApiKeys();
  const createKey = useCreateApiKey();
  const revokeKey = useRevokeApiKey();

  const [createOpen, setCreateOpen] = useState(false);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<ApiKey | null>(null);

  const form = useForm<NewKeyForm>({
    resolver: zodResolver(newKeySchema),
    defaultValues: { name: "", expires_in_days: 0 },
  });

  const handleCreate = form.handleSubmit((data) => {
    createKey.mutate(
      {
        name: data.name,
        expires_in_days: data.expires_in_days && data.expires_in_days > 0
          ? data.expires_in_days
          : null,
      },
      {
        onSuccess: (result) => {
          setCreateOpen(false);
          form.reset();
          setRevealedKey(result.key);
        },
      },
    );
  });

  const handleRevoke = () => {
    if (!revokeTarget) return;
    revokeKey.mutate(revokeTarget.id, {
      onSuccess: () => setRevokeTarget(null),
    });
  };

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-start justify-between space-y-0">
          <div className="space-y-1">
            <CardTitle>API Keys</CardTitle>
            <CardDescription>
              Generate keys for programmatic access to WebGuard AI
            </CardDescription>
          </div>
          <Button
            size="sm"
            onClick={() => setCreateOpen(true)}
            leftIcon={<Plus />}
          >
            New Key
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 2 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : !keys || keys.length === 0 ? (
            <EmptyState
              icon={KeyRound}
              title="No API keys yet"
              description="Create your first API key to access WebGuard AI programmatically."
              action={{
                label: "Create API Key",
                onClick: () => setCreateOpen(true),
                icon: Plus,
              }}
            />
          ) : (
            <ul className="divide-y divide-border">
              {keys.map((key) => (
                <li
                  key={key.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                      <Key className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {key.name}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-2xs text-muted-foreground">
                        <code className="rounded bg-muted px-1.5 py-0.5 font-mono">
                          {key.prefix}…
                        </code>
                        <span>
                          Created{" "}
                          {format(new Date(key.created_at), "MMM d, yyyy")}
                        </span>
                        {key.last_used_at && (
                          <span>
                            · Last used{" "}
                            {format(
                              new Date(key.last_used_at),
                              "MMM d, yyyy",
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {key.expires_at && (
                      <Badge variant="outline" size="sm">
                        Expires{" "}
                        {format(new Date(key.expires_at), "MMM d")}
                      </Badge>
                    )}
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setRevokeTarget(key)}
                      className="text-muted-foreground hover:text-critical"
                      aria-label={`Revoke ${key.name}`}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Create dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create API Key</DialogTitle>
            <DialogDescription>
              Give your key a descriptive name so you can identify it later.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreate} className="space-y-4" noValidate>
            <div className="space-y-2">
              <label htmlFor="key-name" className="text-sm font-medium">
                Name
              </label>
              <Input
                id="key-name"
                placeholder="Production backend"
                error={!!form.formState.errors.name}
                disabled={createKey.isPending}
                {...form.register("name")}
              />
              {form.formState.errors.name && (
                <p className="text-xs text-critical">
                  {form.formState.errors.name.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <label htmlFor="key-expiry" className="text-sm font-medium">
                Expires in (days, optional)
              </label>
              <Input
                id="key-expiry"
                type="number"
                min={0}
                placeholder="0 = never"
                disabled={createKey.isPending}
                {...form.register("expires_in_days")}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
                disabled={createKey.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" loading={createKey.isPending}>
                Create Key
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reveal dialog */}
      <Dialog
        open={!!revealedKey}
        onOpenChange={(open) => !open && setRevealedKey(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>API Key Created</DialogTitle>
            <DialogDescription>
              Copy this key now. For security reasons, it won&apos;t be shown
              again.
            </DialogDescription>
          </DialogHeader>

          <Alert variant="warning">
            <AlertTitle>Store this key securely</AlertTitle>
            <AlertDescription>
              Treat it like a password. Never commit it to version control or
              share it publicly.
            </AlertDescription>
          </Alert>

          <div className="flex items-center gap-2 rounded-md border border-border bg-muted/50 p-3">
            <code className="min-w-0 flex-1 break-all font-mono text-xs">
              {revealedKey}
            </code>
            <CopyButton value={revealedKey ?? ""} />
          </div>

          <DialogFooter>
            <Button onClick={() => setRevealedKey(null)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Revoke confirmation */}
      <ConfirmDialog
        open={!!revokeTarget}
        onOpenChange={(open) => !open && setRevokeTarget(null)}
        onConfirm={handleRevoke}
        title={`Revoke "${revokeTarget?.name}"?`}
        description="Any application using this key will immediately lose access. This action cannot be undone."
        confirmLabel="Revoke Key"
        variant="destructive"
        icon={AlertTriangle}
        loading={revokeKey.isPending}
      />
    </>
  );
}