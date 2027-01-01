"use client";

import * as React from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Loader2,
  MessageCircle,
  PhoneOff,
  ShieldOff,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ReportDTO, ReportShareLinkDTO } from "@/types/domain";

interface ActiveShareItem {
  tokenHash: string;
  expiresAtIso: string;
  createdAtIso: string;
  accessCount: number;
}

export function WhatsAppShareDialog({
  open,
  onOpenChange,
  report,
  patientMobile,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  report: ReportDTO | null;
  patientMobile: string | null;
}) {
  const [creating, setCreating] = React.useState(false);
  const [shareData, setShareData] = React.useState<ReportShareLinkDTO | null>(
    null
  );
  const [messageText, setMessageText] = React.useState("");
  const [activeTokens, setActiveTokens] = React.useState<ActiveShareItem[]>([]);
  const [copied, setCopied] = React.useState(false);
  const [revokingHash, setRevokingHash] = React.useState<string | null>(null);

  const refreshActiveTokens = React.useCallback(async (reportId: string) => {
    try {
      const res = await fetch(
        `/api/reports/share?reportId=${encodeURIComponent(reportId)}`
      );
      if (!res.ok) return;
      const data = (await res.json()) as { activeTokens?: ActiveShareItem[] };
      setActiveTokens(data.activeTokens ?? []);
    } catch {
      // Ignore network errors
    }
  }, []);

  React.useEffect(() => {
    if (!open || !report) {
      return;
    }
    const controller = new AbortController();
    fetch(`/api/reports/share?reportId=${encodeURIComponent(report.id)}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { activeTokens?: ActiveShareItem[] } | null) => {
        if (data?.activeTokens) {
          setActiveTokens(data.activeTokens);
        }
      })
      .catch(() => {});

    return () => {
      controller.abort();
    };
  }, [open, report]);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setShareData(null);
      setMessageText("");
      setCopied(false);
    }
    onOpenChange(nextOpen);
  }

  async function handleGenerateLink() {
    if (!report) return;
    setCreating(true);
    try {
      const res = await fetch("/api/reports/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportId: report.id }),
      });

      const data = (await res.json()) as {
        share?: ReportShareLinkDTO;
        error?: { message?: string };
      };

      if (!res.ok || !data.share) {
        toast.error(data.error?.message ?? "Could not generate secure link.");
        return;
      }

      setShareData(data.share);
      setMessageText(data.share.prefilledMessage);
      toast.success("Secure 72-hour verified report link created.");
      await refreshActiveTokens(report.id);
    } catch {
      toast.error("Network error while creating share link.");
    } finally {
      setCreating(false);
    }
  }

  async function handleRevoke(tokenHash: string) {
    if (!report) return;
    setRevokingHash(tokenHash);
    try {
      const res = await fetch("/api/reports/share", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tokenHash }),
      });
      if (!res.ok) {
        toast.error("Could not revoke share link.");
        return;
      }
      toast.success("Share link revoked immediately.");
      if (shareData?.tokenHash === tokenHash) {
        setShareData(null);
      }
      await refreshActiveTokens(report.id);
    } catch {
      toast.error("Network error while revoking share link.");
    } finally {
      setRevokingHash(null);
    }
  }

  async function handleCopy() {
    if (!shareData) return;
    await navigator.clipboard.writeText(shareData.shareUrl);
    setCopied(true);
    toast.success("Secure report link copied.");
    setTimeout(() => setCopied(false), 2000);
  }

  const computedWhatsAppHref = React.useMemo(() => {
    if (!shareData || !patientMobile) return null;
    const digits = patientMobile.replace(/\D/g, "").slice(-10);
    if (!/^[6-9]\d{9}$/.test(digits)) return null;
    return `https://wa.me/91${digits}?text=${encodeURIComponent(messageText)}`;
  }, [shareData, patientMobile, messageText]);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl border-white/85 bg-white/92 backdrop-blur-2xl sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[#1F1F1F]">
            <MessageCircle className="size-5 text-emerald-600" />
            Share Verified Report via WhatsApp
          </DialogTitle>
          <DialogDescription className="text-[#6B7280]">
            Generates a short-lived (72h), revocable link to the verified PDF.
            Review the message below and manually click Send in WhatsApp.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {!shareData ? (
            <div className="space-y-3 rounded-xl border border-emerald-200/80 bg-emerald-50/75 p-4 text-xs text-emerald-950">
              <p>
                Only professionally verified reports can be shared. Generating a
                new link creates an encrypted, revocable patient view.
              </p>
              <Button
                type="button"
                disabled={creating || !report}
                onClick={handleGenerateLink}
                className="brand-gradient-btn h-10 w-full rounded-xl border-0 font-semibold text-white"
              >
                {creating ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Generating Secure Link...
                  </>
                ) : (
                  "Generate Secure Report Link"
                )}
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Secure Patient Link (72h)</Label>
                <div className="flex gap-2">
                  <input
                    readOnly
                    value={shareData.shareUrl}
                    className="h-9 flex-1 rounded-xl border border-[#6B7280]/20 bg-[#E8E6FA]/30 px-3 font-mono text-xs text-[#1F1F1F]"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleCopy}
                    className="rounded-xl"
                  >
                    {copied ? (
                      <Check className="size-4 text-emerald-600" />
                    ) : (
                      <Copy className="size-4" />
                    )}
                    Copy
                  </Button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="wa-message" className="text-xs">
                  Prefilled Message (Review before opening WhatsApp)
                </Label>
                <Textarea
                  id="wa-message"
                  rows={5}
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  className="rounded-xl bg-white text-xs"
                />
              </div>

              {computedWhatsAppHref ? (
                <Button
                  asChild
                  className="h-10 w-full rounded-xl border-0 bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  <a
                    href={computedWhatsAppHref}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <MessageCircle className="size-4" />
                    Open in WhatsApp &amp; Send Manually
                    <ExternalLink className="size-3.5" />
                  </a>
                </Button>
              ) : (
                <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/85 px-3 py-2.5 text-xs text-amber-900">
                  <PhoneOff className="size-4 shrink-0 text-amber-600" />
                  <span>
                    Patient has no mobile number on file. Copy the secure link
                    above to share manually.
                  </span>
                </div>
              )}
            </div>
          )}

          {activeTokens.length > 0 ? (
            <div className="space-y-2 border-t border-[#6B7280]/15 pt-3">
              <p className="text-xs font-semibold text-[#1F1F1F]">
                Active Share Links ({activeTokens.length})
              </p>
              <div className="space-y-1.5">
                {activeTokens.map((t) => (
                  <div
                    key={t.tokenHash}
                    className="flex items-center justify-between rounded-xl border border-[#6B7280]/15 bg-[#F8D7DD]/25 px-3 py-2 text-[11px]"
                  >
                    <div>
                      <p className="font-mono text-[#1F1F1F]">
                        Link #{t.tokenHash.slice(0, 8)} · Views: {t.accessCount}
                      </p>
                      <p className="text-[#6B7280]">
                        Expires{" "}
                        {new Date(t.expiresAtIso).toLocaleString("en-IN")}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="xs"
                      variant="destructive"
                      disabled={revokingHash === t.tokenHash}
                      onClick={() => handleRevoke(t.tokenHash)}
                      className="rounded-lg"
                    >
                      <ShieldOff className="size-3" />
                      Revoke
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
