"use client";

import { useRouter } from "next/navigation";
import { AlertTriangle, ExternalLink, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/glass/GlassCard";

export function FirebaseSetupCard({
  projectId,
  missingKeys,
  reason,
}: {
  projectId?: string;
  missingKeys?: string[];
  reason?: string;
}) {
  const router = useRouter();
  const safeProjectId = projectId?.trim() || "";
  const firestoreUrl = safeProjectId
    ? `https://console.firebase.google.com/project/${encodeURIComponent(safeProjectId)}/firestore`
    : "https://console.firebase.google.com/";
  const storageUrl = safeProjectId
    ? `https://console.firebase.google.com/project/${encodeURIComponent(safeProjectId)}/storage`
    : "https://console.firebase.google.com/";
  const enableFirestoreApiUrl = safeProjectId
    ? `https://console.developers.google.com/apis/api/firestore.googleapis.com/overview?project=${encodeURIComponent(safeProjectId)}`
    : null;

  return (
    <GlassCard padding="lg" className="w-full max-w-xl space-y-4">
      <div className="flex items-center gap-2.5 text-amber-700">
        <AlertTriangle className="size-5 shrink-0" />
        <h2 className="text-base font-semibold">
          {missingKeys && missingKeys.length > 0
            ? "Firebase Admin Configuration Required"
            : "Enable Cloud Firestore & Storage in Firebase"}
        </h2>
      </div>

      {missingKeys && missingKeys.length > 0 ? (
        <>
          <p className="text-sm text-[#6B7280]">
            Your project is missing these server-side Service Account keys in{" "}
            <code>.env.local</code>:
          </p>
          <ul className="list-disc space-y-1 pl-5 font-mono text-xs text-[#1F1F1F]">
            {missingKeys.map((key) => (
              <li key={key}>{key}</li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <p className="text-sm text-[#6B7280]">
            Your Service Account credentials loaded, but Firebase project{" "}
            <code className="rounded bg-[#F8D7DD]/70 px-1.5 py-0.5 font-semibold text-[#6B0F2D]">
              {safeProjectId || "unknown"}
            </code>{" "}
            still needs <strong>Cloud Firestore</strong> and{" "}
            <strong>Firebase Storage</strong> enabled before clinics can be
            created.
          </p>

          {reason ? (
            <div className="rounded-xl border border-amber-200/80 bg-amber-50/75 px-3.5 py-2.5 font-mono text-[11px] leading-relaxed text-amber-900 break-words">
              {reason}
            </div>
          ) : null}

          <div className="rounded-xl border border-[#E8E6FA] bg-[#E8E6FA]/55 p-3.5 text-xs leading-relaxed text-[#1F1F1F]">
            <p className="font-semibold text-[#6B0F2D]">
              Complete these 2 steps in Firebase Console:
            </p>
            <ol className="mt-1.5 list-decimal space-y-1.5 pl-4">
              <li>
                Open <strong>Firestore Database</strong> → click{" "}
                <strong>Create database</strong> (choose{" "}
                <strong>Production mode</strong>, Native edition, e.g.{" "}
                <code>asia-south1</code>).
              </li>
              <li>
                Open <strong>Storage</strong> → click{" "}
                <strong>Get started</strong> to provision the storage bucket.
              </li>
              <li>
                Wait 15–30 seconds for Google Cloud API activation, then click{" "}
                <strong>Retry Connection</strong> below.
              </li>
            </ol>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {enableFirestoreApiUrl ? (
              <Button
                asChild
                variant="outline"
                className="h-9 rounded-xl border-[#D6336C]/25 bg-white/80 text-xs font-medium text-[#6B0F2D]"
              >
                <a
                  href={enableFirestoreApiUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Enable Firestore API
                  <ExternalLink className="size-3.5" />
                </a>
              </Button>
            ) : null}
            <Button
              asChild
              variant="outline"
              className="h-9 rounded-xl border-[#D6336C]/25 bg-white/80 text-xs font-medium text-[#6B0F2D]"
            >
              <a href={firestoreUrl} target="_blank" rel="noreferrer">
                Open Firestore
                <ExternalLink className="size-3.5" />
              </a>
            </Button>
            <Button
              asChild
              variant="outline"
              className="h-9 rounded-xl border-[#D6336C]/25 bg-white/80 text-xs font-medium text-[#6B0F2D]"
            >
              <a href={storageUrl} target="_blank" rel="noreferrer">
                Open Storage
                <ExternalLink className="size-3.5" />
              </a>
            </Button>
            <Button
              type="button"
              onClick={() => router.refresh()}
              className="brand-gradient-btn h-9 rounded-xl border-0 px-4 text-xs font-semibold text-white"
            >
              <RefreshCw className="size-3.5" />
              Retry Connection
            </Button>
          </div>
        </>
      )}
    </GlassCard>
  );
}
