const DAY_MS = 24 * 60 * 60 * 1000;

/** How many days ahead the list flags a document that is about to be deleted. */
export const RETENTION_WARNING_DAYS = 10;

/**
 * The moment before which a document counts as untouched for too long.
 *
 * @param retentionDays - How long a document is kept after its last change.
 * @param now - The current time.
 */
export function retentionThreshold(
    retentionDays: number,
    now = new Date(),
): Date {
    return new Date(now.getTime() - retentionDays * DAY_MS);
}

/**
 * Days left, rounded up, until the sweep deletes a document, counted from its
 * last change. Zero means it is overdue and goes at the next sweep; a change
 * newer than `now`, when the caller's clock lags, counts as just made.
 *
 * @param updatedAt - When the document last changed.
 * @param retentionDays - How long a document is kept after its last change.
 * @param now - The current time.
 */
export function daysUntilDeletion(
    updatedAt: Date,
    retentionDays: number,
    now = new Date(),
): number {
    const deletesAt = updatedAt.getTime() + retentionDays * DAY_MS;
    const days = Math.ceil((deletesAt - now.getTime()) / DAY_MS);
    return Math.min(retentionDays, Math.max(0, days));
}
