import type { StoredDetection } from "~/types/storedDocument";

/** A detection's id from its document, type and place, a table cell included. */
export function detectionId(
    documentId: string,
    label: string,
    start: number,
    cell?: StoredDetection["cell"],
): string {
    return cell
        ? `${documentId}:${cell.sheet}:${cell.row}:${cell.column}:${label}:${start}`
        : `${documentId}:${label}:${start}`;
}
