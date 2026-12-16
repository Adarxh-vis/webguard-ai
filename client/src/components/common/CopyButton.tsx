import { Check, Copy } from "lucide-react";

import { Button, type ButtonProps } from "@/components/ui/button";
import { useClipboard } from "@/hooks/useClipboard";
import { cn } from "@/lib/utils/cn";

interface CopyButtonProps extends Omit<ButtonProps, "onClick" | "children"> {
  value: string;
  label?: string;
  copiedLabel?: string;
  showLabel?: boolean;
}

export function CopyButton({
  value,
  label = "Copy",
  copiedLabel = "Copied!",
  showLabel = false,
  variant = "ghost",
  size = showLabel ? "sm" : "icon-sm",
  className,
  ...props
}: CopyButtonProps) {
  const { copied, copy } = useClipboard();

  const handleCopy = async () => {
    await copy(value);
  };

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      onClick={handleCopy}
      className={cn("shrink-0", className)}
      aria-label={copied ? copiedLabel : label}
      {...props}
    >
      {copied ? (
        <Check className="text-safe" />
      ) : (
        <Copy />
      )}
      {showLabel && <span>{copied ? copiedLabel : label}</span>}
    </Button>
  );
}