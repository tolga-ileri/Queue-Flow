"use client";

import { useCallback, useState } from "react";
import { Check, Copy, Download, Loader2 } from "lucide-react";
import { toPng } from "html-to-image";
import { Button } from "@/components/ui/button";

type QrDownloadButtonProps = {
  posterRef: React.RefObject<HTMLDivElement | null>;
  joinUrl: string;
  fileName: string;
};

export function QrDownloadButton({ posterRef, joinUrl, fileName }: QrDownloadButtonProps) {
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleDownload = useCallback(async () => {
    const node = posterRef.current;
    if (!node) return;

    setDownloading(true);
    try {
      const dataUrl = await toPng(node, {
        pixelRatio: 3,
        cacheBust: true,
        backgroundColor: "#0f172a",
      });
      const link = document.createElement("a");
      link.download = `${fileName}.png`;
      link.href = dataUrl;
      link.click();
    } finally {
      setDownloading(false);
    }
  }, [posterRef, fileName]);

  const handleCopy = useCallback(async () => {
    await navigator.clipboard.writeText(joinUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }, [joinUrl]);

  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" onClick={handleDownload} disabled={downloading}>
        {downloading ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <Download className="size-4" />
        )}
        Download poster
      </Button>
      <Button type="button" variant="outline" onClick={handleCopy}>
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
        {copied ? "Copied" : "Copy join link"}
      </Button>
    </div>
  );
}
