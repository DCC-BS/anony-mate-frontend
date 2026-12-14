import {
    type TableLayout,
    TableLayoutSchema,
    type TableRedactResult,
    TableRedactResultSchema,
} from "#shared/types/redactTypes";
import type { StoredDocument } from "~/types/storedDocument";
import type { TaskStateListener } from "~/utils/apiTask";

/**
 * Posts a table file with its options to one of the table routes. The options
 * go gzipped, since the cells of a large table come to many megabytes of text.
 */
async function postTable(
    route: string,
    file: Blob,
    name: string,
    options: object,
): Promise<unknown> {
    const gzipped = await new Response(
        new Blob([JSON.stringify(options)])
            .stream()
            .pipeThrough(new CompressionStream("gzip")),
    ).blob();
    const formData = new FormData();
    formData.append("file", file, name);
    formData.append("options", gzipped, "options.json.gz");
    return $fetch<unknown>(route, {
        method: "POST",
        body: formData,
        headers: { "X-Client-Id": clientId() },
    });
}

/** The upload of a table document, which every step sends again. */
function tableFile(document: StoredDocument): Blob {
    if (!document.file) {
        throw new Error(
            "The table's upload is no longer stored; queue it again with its file.",
        );
    }
    return document.file;
}

/**
 * Reads a table file's sheets and columns.
 *
 * @param document - The document, with the upload on it.
 * @param delimiter - Separator to read a CSV with; detected when not given.
 * @param onState - Where to report the task's state.
 * @returns The sheets with their columns and a few values of each.
 */
export function readTableLayout(
    document: StoredDocument,
    delimiter: string | null,
    onState?: TaskStateListener,
): Promise<TableLayout> {
    return runApiTask(
        () =>
            postTable("/api/table-layout", tableFile(document), document.name, {
                delimiter,
            }),
        TableLayoutSchema,
        onState,
    );
}

/**
 * Detects what is to be redacted in the picked columns of a table file.
 *
 * @param document - The document, with the upload and the picked columns.
 * @param onState - Where to report the task's state and the scan's progress.
 * @returns The picked columns' values and every detection in them.
 */
export function redactTable(
    document: StoredDocument,
    onState?: TaskStateListener,
): Promise<TableRedactResult> {
    return runApiTask(
        () =>
            postTable("/api/redact-table", tableFile(document), document.name, {
                entity_types: document.entityTypes,
                threshold: document.threshold,
                // Applied here, as for text, so a term added later takes
                // effect without asking the API again.
                blacklist: [],
                delimiter: document.table?.delimiter ?? null,
                columns: document.table?.picked ?? [],
            }),
        TableRedactResultSchema,
        onState,
    );
}

/** Where a cell stands in a table file. */
export interface TableCellPosition {
    sheet: string;
    row: number;
    column: number;
}

/** The new text of one cell, to write into the file. */
export interface TableCellText extends TableCellPosition {
    text: string;
}

/** One cell's key, by sheet, row and column, to group detections by. */
export function cellKey(sheet: string, row: number, column: number): string {
    return `${sheet}\u0000${row}\u0000${column}`;
}

/** Which file a table review is written to. */
export type TableExportFormat = "original" | "csv";

/** A table file as the API wrote it, with the name it gave the file. */
export interface WrittenTable {
    file: Blob;
    filename: string;
}

/**
 * The name in a `Content-Disposition` header: the encoded `filename*` when
 * there is one, since it carries any script, else the plain `filename`.
 */
export function dispositionFilename(header: string | null): string | undefined {
    const encoded = header?.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
    if (encoded) {
        return decodeURIComponent(encoded);
    }
    return header?.match(/filename="([^"]+)"/i)?.[1];
}

/**
 * Has the reviewed cells written into the table file.
 *
 * @param document - The document, with the upload and its layout.
 * @param format - Its own format, or CSV.
 * @param cells - The cells to change; every other cell stays as it is.
 * @param onState - Where to report the task's state.
 * @returns The written file, with the name the API gave it.
 */
export async function writeTable(
    document: StoredDocument,
    format: TableExportFormat,
    cells: TableCellText[],
    onState?: TaskStateListener,
): Promise<WrittenTable> {
    const resourceId = await awaitApiTask(
        () =>
            postTable("/api/write-table", tableFile(document), document.name, {
                delimiter: document.table?.delimiter ?? null,
                format,
                cells,
            }),
        onState,
    );
    const response = await $fetch.raw<Blob>(`/api/table-file/${resourceId}`, {
        responseType: "blob",
    });
    return {
        file: response._data as Blob,
        filename:
            dispositionFilename(response.headers.get("content-disposition")) ??
            document.name,
    };
}
