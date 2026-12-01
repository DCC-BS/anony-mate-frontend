import { describe, expect, it } from "vitest";
import type { StoredDocument } from "~/types/storedDocument";
import { isDownloadablePdf, uniqueFileNames } from "~/utils/documentDownload";

function stored(extra: Partial<StoredDocument>): StoredDocument {
    return {
        id: "d",
        name: "bericht.pdf",
        status: "ready",
        pdfReview: false,
        markedPdf: false,
        ...extra,
    } as StoredDocument;
}

describe("isDownloadablePdf", () => {
    it("takes a ready PDF review that kept its original", () => {
        expect(
            isDownloadablePdf(stored({ pdfReview: true, file: new Blob() })),
        ).toBe(true);
    });

    it("takes a PDF that came back marked", () => {
        expect(
            isDownloadablePdf(
                stored({ markedPdf: true, markedFile: new Blob() }),
            ),
        ).toBe(true);
    });

    it("leaves out text reviews and documents still at work", () => {
        expect(isDownloadablePdf(stored({}))).toBe(false);
        expect(
            isDownloadablePdf(
                stored({
                    pdfReview: true,
                    file: new Blob(),
                    status: "redacting",
                }),
            ),
        ).toBe(false);
    });
});

describe("uniqueFileNames", () => {
    it("numbers repeated names before the extension", () => {
        expect(uniqueFileNames(["a.pdf", "b.pdf", "a.pdf", "a.pdf"])).toEqual([
            "a.pdf",
            "b.pdf",
            "a (2).pdf",
            "a (3).pdf",
        ]);
    });
});
