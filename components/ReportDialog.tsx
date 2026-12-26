import { useState } from "react";
import { reportPost, type ReportTarget } from "../lib/db/community";
import { REPORT_REASONS, reportThanks, type ReportReason } from "../lib/reportRules";
import { ActionSheetDialog } from "./ActionSheetDialog";

/**
 * Asks why, sends the report, and says whether it arrived. `onReported` runs
 * once the parent has closed the thank-you, so the screen can move on then.
 */
export function ReportDialog({
  target,
  onClose,
  onReported,
}: {
  target: ReportTarget | null;
  onClose: () => void;
  onReported: (target: ReportTarget) => void;
}) {
  const [result, setResult] = useState<{ target: ReportTarget; reason: ReportReason; ok: boolean } | null>(null);

  const send = async (to: ReportTarget, reason: ReportReason) => {
    try {
      await reportPost(to, reason);
      setResult({ target: to, reason, ok: true });
    } catch {
      setResult({ target: to, reason, ok: false });
    }
  };

  return (
    <ActionSheetDialog
      visible={!!target || !!result}
      title={
        result
          ? result.ok
            ? reportThanks(result.reason)
            : "Your report didn't send. Check your connection and try again."
          : `What's wrong with this ${target?.replyId ? "reply" : "question"}? They won't know it was you.`
      }
      titleLines={6}
      cancelLabel={result?.ok ? "Done" : "Cancel"}
      options={
        result
          ? result.ok
            ? []
            : [{ label: "Try again", onPress: () => void send(result.target, result.reason) }]
          : target
            ? REPORT_REASONS.map(({ reason, label }) => ({
                label,
                destructive: reason === "danger",
                onPress: () => void send(target, reason),
              }))
            : []
      }
      onDismiss={() => {
        if (result?.ok) onReported(result.target);
        setResult(null);
        onClose();
      }}
    />
  );
}
