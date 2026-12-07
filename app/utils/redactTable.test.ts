import { describe, expect, it } from "vitest";
import { dispositionFilename } from "./redactTable";

describe("dispositionFilename", () => {
    it("prefers the encoded name, which carries any script", () => {
        expect(
            dispositionFilename(
                `attachment; filename="Na_rt.anonymisiert.xlsx"; filename*=UTF-8''Na%C4%8Drt.anonymisiert.xlsx`,
            ),
        ).toBe("Načrt.anonymisiert.xlsx");
    });

    it("falls back to the plain name", () => {
        expect(
            dispositionFilename(
                `attachment; filename="kunden.anonymisiert.csv"`,
            ),
        ).toBe("kunden.anonymisiert.csv");
    });

    it("gives nothing without a header", () => {
        expect(dispositionFilename(null)).toBeUndefined();
    });
});
