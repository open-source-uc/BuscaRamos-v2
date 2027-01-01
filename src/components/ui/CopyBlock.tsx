"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/Button";

export default function CopyBlock({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("No pudimos copiarlo. Selecciona el texto y cópialo a mano.");
    }
  }

  return (
    <div className="border-border bg-muted flex items-start gap-2 rounded-md border p-2 pl-4">
      <pre className="text-foreground min-w-0 flex-1 overflow-x-auto py-2 text-sm">
        <code>{text}</code>
      </pre>
      <Button
        variant="outline"
        size="sm"
        className="shrink-0"
        onClick={handleCopy}
        aria-label={copied ? "Copiado" : label}
      >
        {copied ? (
          <Check className="h-4 w-4 fill-none" fillOpacity={0} aria-hidden="true" />
        ) : (
          <Copy className="h-4 w-4 fill-none" fillOpacity={0} aria-hidden="true" />
        )}
      </Button>
    </div>
  );
}
