"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { LifeBuoy, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { GlassCard } from "@/components/glass/GlassCard";
import {
  supportRequestInputSchema,
  type SupportRequestInput,
} from "@/lib/validation/clinic";

export function SupportRequestForm() {
  const [submitting, setSubmitting] = React.useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SupportRequestInput>({
    resolver: zodResolver(supportRequestInputSchema),
    defaultValues: {
      subject: "",
      category: "technical",
      message: "",
    },
  });

  async function onSubmit(values: SupportRequestInput) {
    setSubmitting(true);
    try {
      const res = await fetch("/api/settings/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });

      const data = (await res.json()) as {
        error?: { message?: string };
      };

      if (!res.ok) {
        toast.error(data.error?.message ?? "Could not submit support request.");
        return;
      }

      toast.success("Support request sent to the LabSync team.");
      reset();
    } catch {
      toast.error("Network error while sending support request.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <GlassCard>
      <div className="mb-5 flex items-center gap-3">
        <div className="flex size-10 items-center justify-center rounded-2xl bg-[#E8E6FA] text-[#6B0F2D]">
          <LifeBuoy className="size-5" />
        </div>
        <div>
          <h2 className="text-base font-semibold text-[#1F1F1F]">
            Contact LabSync Support
          </h2>
          <p className="text-xs text-[#6B7280]">
            Need help with your account or clinic setup? Send a request directly
            to platform support.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="support-subject">Subject</Label>
            <Input
              id="support-subject"
              placeholder="Brief summary of your question"
              className="h-10 rounded-xl border-white/80 bg-white/80"
              {...register("subject")}
            />
            {errors.subject ? (
              <p className="text-xs font-medium text-rose-600">
                {errors.subject.message}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="support-category">Category</Label>
            <select
              id="support-category"
              className="h-10 w-full rounded-xl border border-white/80 bg-white/80 px-3 text-sm text-[#1F1F1F] outline-none focus:ring-2 focus:ring-[#D6336C]/40"
              {...register("category")}
            >
              <option value="technical">Technical Help</option>
              <option value="account">Account &amp; Activation</option>
              <option value="verification_help">Report Verification</option>
              <option value="billing">Billing &amp; Invoices</option>
              <option value="other">Other</option>
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="support-message">Message</Label>
          <Textarea
            id="support-message"
            rows={3}
            placeholder="Describe how we can assist your clinic..."
            className="rounded-xl border-white/80 bg-white/80"
            {...register("message")}
          />
          {errors.message ? (
            <p className="text-xs font-medium text-rose-600">
              {errors.message.message}
            </p>
          ) : null}
        </div>

        <div className="flex justify-end">
          <Button
            type="submit"
            disabled={submitting}
            variant="outline"
            className="h-10 rounded-xl border-[#D6336C]/25 bg-white/80 px-5 font-medium text-[#6B0F2D] hover:bg-[#F8D7DD]/45"
          >
            {submitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Sending...
              </>
            ) : (
              <>
                <Send className="size-4" />
                Submit Support Request
              </>
            )}
          </Button>
        </div>
      </form>
    </GlassCard>
  );
}
