import { describe, expect, it } from "vitest";
import {
    daysUntilDeletion,
    RETENTION_WARNING_DAYS,
    retentionThreshold,
} from "~/utils/documentRetention";

const DAY = 24 * 60 * 60 * 1000;
const now = new Date("2026-12-01T12:00:00Z");
const daysAgo = (days: number) => new Date(now.getTime() - days * DAY);

describe("daysUntilDeletion", () => {
    it("counts the full period for a document changed just now", () => {
        expect(daysUntilDeletion(now, 30, now)).toBe(30);
    });

    it("reaches the warning window ten days before deletion", () => {
        expect(daysUntilDeletion(daysAgo(20), 30, now)).toBe(
            RETENTION_WARNING_DAYS,
        );
        expect(daysUntilDeletion(daysAgo(19.5), 30, now)).toBe(11);
    });

    it("rounds a part day up and never goes below zero", () => {
        expect(daysUntilDeletion(daysAgo(29.5), 30, now)).toBe(1);
        expect(daysUntilDeletion(daysAgo(31), 30, now)).toBe(0);
    });
});

describe("daysUntilDeletion with a lagging clock", () => {
    it("never counts more than the retention period", () => {
        const later = new Date(now.getTime() + 60_000);
        expect(daysUntilDeletion(later, 30, now)).toBe(30);
    });
});

describe("retentionThreshold", () => {
    it("lies the retention period before now", () => {
        expect(retentionThreshold(30, now)).toEqual(daysAgo(30));
    });
});
