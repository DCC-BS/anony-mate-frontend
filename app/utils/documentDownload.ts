import type { StoredDocument } from "~/types/storedDocument";

/**
 * Whether the list can hand a document out as a marked PDF: a PDF review
 * written from its stored answer, or a PDF that came back marked from an
 * earlier version.
 */
export function isDownloadablePdf(document: StoredDocument): boolean {
    if (document.status !== "ready") {
        return false;
    }
    return (
        (document.pdfReview && document.file !== undefined) ||
        document.markedFile !== undefined
    );
}

/**
 * Makes file names unique inside one archive, `a.pdf` twice becoming `a.pdf`
 * and `a (2).pdf`, so no file overwrites another.
 */
export function uniqueFileNames(names: string[]): string[] {
    const seen = new Map<string, number>();
    return names.map((name) => {
        const count = (seen.get(name) ?? 0) + 1;
        seen.set(name, count);
        return count === 1
            ? name
            : name.replace(/(\.[^.]*)?$/, ` (${count})$1`);
    });
}
