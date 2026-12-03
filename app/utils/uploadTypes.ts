/** Table files: read as tables and reviewed cell by cell, not converted to text. */
export const TABLE_SUFFIXES = [".csv", ".xlsx", ".xlsm", ".xls", ".parquet"];

/** File types the backend accepts (mirrors validate_mimetype and the table formats in the API). */
export const UPLOAD_ACCEPT = [
    ".pdf,.docx,.pptx,.html,.adoc,.md,.txt,.png,.jpg,.jpeg,.tiff,.bmp,.gif,.webp",
    ...TABLE_SUFFIXES,
].join(",");

/** Whether a file is a table, judged by its name: browsers give CSV and Parquet no reliable type. */
export function isTable(file: { name?: string }): boolean {
    const name = (file.name ?? "").toLowerCase();
    return TABLE_SUFFIXES.some((suffix) => name.endsWith(suffix));
}

/**
 * Whether a file is a PDF, the only kind that can come back marked for
 * redaction. Judged by its type, or by its name when the browser gives none.
 */
export function isPdf(file: Blob & { name?: string }): boolean {
    return (
        file.type === "application/pdf" ||
        (file.name ?? "").toLowerCase().endsWith(".pdf")
    );
}

/** The name a marked PDF is saved under: `bericht.pdf` becomes `bericht.markiert.pdf`. */
export function markedPdfName(name: string): string {
    const stem = name.replace(/\.pdf$/i, "");
    return `${stem}.markiert.pdf`;
}
