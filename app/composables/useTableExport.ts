import type { StoredDetection, StoredDocument } from "~/types/storedDocument";
import type { TableCellText, TableExportFormat } from "~/utils/redactTable";

/**
 * Writes a table review into the table file, as the preview shows it.
 *
 * Each cell with a detection is written here, with the same redaction style
 * and replacements as the preview; the API puts the cells into the file, in
 * its own format or as CSV, and leaves every other cell as it is.
 *
 * @param document - The table document, with its upload and its columns.
 * @param detections - The detections the review shows.
 * @param replacements - Replacement template per entity type.
 * @param blackout - Write redactions as black bars rather than placeholders.
 * @returns The export action and whether it is running.
 */
export function useTableExport(
    document: MaybeRefOrGetter<StoredDocument | undefined>,
    detections: MaybeRefOrGetter<StoredDetection[]>,
    replacements: MaybeRefOrGetter<Record<string, string>>,
    blackout: MaybeRefOrGetter<boolean>,
) {
    const { t } = useI18n();
    const toast = useToast();
    const logger = useLogger();
    const { buildRedactedText } = useDocumentExport();

    const isExporting = ref(false);

    /** Every cell the review changes, written as the export writes it. */
    function changedCells(): TableCellText[] {
        const columns = toValue(document)?.table?.columns ?? [];
        const byCell = Map.groupBy(
            toValue(detections).filter((detection) => detection.cell),
            ({ cell }) =>
                cellKey(cell?.sheet ?? "", cell?.row ?? 0, cell?.column ?? 0),
        );

        return columns.flatMap((column) =>
            column.values.flatMap((value, index) => {
                const row = index + 1;
                const found = byCell.get(
                    cellKey(column.sheet, row, column.index),
                );
                if (!found) {
                    return [];
                }
                const text = buildRedactedText(
                    value,
                    found,
                    toValue(blackout) ? "blacked" : "placeholder",
                    toValue(replacements),
                );
                return text === value
                    ? []
                    : [
                          {
                              sheet: column.sheet,
                              row,
                              column: column.index,
                              text,
                          },
                      ];
            }),
        );
    }

    async function exportTable(format: TableExportFormat): Promise<void> {
        const current = toValue(document);
        if (!current || isExporting.value) {
            return;
        }
        isExporting.value = true;
        try {
            const { file, filename } = await writeTable(
                current,
                format,
                changedCells(),
            );
            downloadBlob(file, filename);
        } catch (error) {
            logger.error(describeError(error), "Table export failed");
            toast.add({
                title: t("table.export.failed"),
                color: "error",
                icon: "i-lucide-circle-x",
            });
        } finally {
            isExporting.value = false;
        }
    }

    return { exportTable, isExporting };
}
