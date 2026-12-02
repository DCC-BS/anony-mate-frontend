import { useIntervalFn, useNow } from "@vueuse/core";
import type { StoredDocument } from "~/types/storedDocument";

/**
 * How long documents stay in this browser, and which are about to go.
 *
 * A document is deleted locally once it has not changed for the configured
 * number of days. The list flags it in the last days before that, so its
 * results can still be exported.
 *
 * @returns The retention period and lookups for a document's remaining days.
 */
export function useDocumentRetention() {
    const retentionDays = useRuntimeConfig().public.documentRetentionDays;
    // Hourly is fine-grained enough for a count in days, and keeps a tab left
    // open overnight from showing yesterday's count.
    const now = useNow({
        scheduler: (tick) => useIntervalFn(tick, 60 * 60 * 1000),
    });

    function daysLeft(document: Pick<StoredDocument, "updatedAt">): number {
        return daysUntilDeletion(document.updatedAt, retentionDays, now.value);
    }

    function expiresSoon(document: Pick<StoredDocument, "updatedAt">): boolean {
        return daysLeft(document) <= RETENTION_WARNING_DAYS;
    }

    return { retentionDays, daysLeft, expiresSoon };
}
