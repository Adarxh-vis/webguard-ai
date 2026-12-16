import { useState } from "react";
import { Globe, Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { normalizeUrl, urlSchema } from "@/lib/utils/validators";

interface UrlInputFormProps {
  onSubmit: (url: string) => void;
  loading?: boolean;
  disabled?: boolean;
  placeholder?: string;
  initialValue?: string;
}

export function UrlInputForm({
  onSubmit,
  loading = false,
  disabled = false,
  placeholder = "https://example.com/login",
  initialValue = "",
}: UrlInputFormProps) {
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmed = value.trim();
    if (!trimmed) {
      setError("Please enter a URL");
      return;
    }

    const normalized = normalizeUrl(trimmed);
    const result = urlSchema.safeParse(normalized);

    if (!result.success) {
      setError(result.error.issues[0]?.message ?? "Invalid URL");
      return;
    }

    onSubmit(normalized);
  };

  const handleClear = () => {
    setValue("");
    setError(null);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-2">
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Input
            type="text"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              if (error) setError(null);
            }}
            placeholder={placeholder}
            disabled={disabled || loading}
            error={!!error}
            leftIcon={<Globe />}
            rightIcon={
              value.length > 0 && !loading ? (
                <button
                  type="button"
                  onClick={handleClear}
                  className="pointer-events-auto text-muted-foreground hover:text-foreground"
                  aria-label="Clear"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : undefined
            }
            className="font-mono text-sm"
            autoComplete="off"
            spellCheck={false}
            inputSize="lg"
            aria-label="URL to analyze"
          />
        </div>
        <Button
          type="submit"
          variant="hero"
          size="hero"
          loading={loading}
          disabled={disabled}
          leftIcon={!loading ? <Search /> : undefined}
          className="sm:min-w-[160px]"
        >
          Analyze
        </Button>
      </div>

      {error ? (
        <p className="text-xs text-critical">{error}</p>
      ) : (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-2xs font-semibold uppercase tracking-wider text-muted-foreground">
            Quick Test:
          </span>
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setValue("https://paypa1-security-verification.com/login");
              onSubmit("https://paypa1-security-verification.com/login");
            }}
            className="rounded border border-red-500/30 bg-red-500/10 px-2 py-0.5 text-2xs font-medium text-red-300 hover:bg-red-500/20 transition-colors"
          >
            PayPal Lookalike
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setValue("https://login.microsoft.com.account-security.xyz/auth");
              onSubmit("https://login.microsoft.com.account-security.xyz/auth");
            }}
            className="rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-2xs font-medium text-amber-300 hover:bg-amber-500/20 transition-colors"
          >
            Microsoft Spoof
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setValue("http://192.168.1.1/admin/login.php");
              onSubmit("http://192.168.1.1/admin/login.php");
            }}
            className="rounded border border-border bg-muted/60 px-2 py-0.5 text-2xs font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            Raw IP Host
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setValue("https://github.com/login");
              onSubmit("https://github.com/login");
            }}
            className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-2xs font-medium text-emerald-300 hover:bg-emerald-500/20 transition-colors"
          >
            Legitimate (GitHub)
          </button>
        </div>
      )}
    </form>
  );
}