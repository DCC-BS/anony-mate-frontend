import type { StoredDetection } from "~/types/storedDocument";
import { downloadBlob } from "~/utils/downloadBlob";
import { markedPdfName } from "~/utils/uploadTypes";

/**
 * Writes a PDF review's answer onto the PDF and downloads it, from the review.
 *
 * @param documentId - Id of the document whose marks are written.
 * @param replacements - Replacement template per entity type.
 * @param blackout - Write the areas plain, rather than with their placeholder.
 * @returns The export action and whether it is running.
 */
export function usePdfExport(
    documentId: MaybeRefOrGetter<string>,
    replacements: MaybeRefOrGetter<Record<string, string>>,
    blackout: MaybeRefOrGetter<boolean>,
) {
    const { t } = useI18n();
    const toast = useToast();
    const logger = useLogger();
    const { annotatePdf } = usePdfAnnotation();
    const { getDocument, updateDocument } = getDocumentService();

    const isExportingPdf = ref(false);

    async function exportAsPdf(detections: StoredDetection[]): Promise<void> {
        const document = await getDocument(toValue(documentId));
        if (!document?.file) {
            toast.add({
                title: t("export.pdfMissingFile"),
                color: "error",
                icon: "i-lucide-circle-alert",
            });
            return;
        }

        isExportingPdf.value = true;
        try {
            const marked = await annotatePdf(
                document.file,
                document.name,
                detections,
                toValue(replacements),
                toValue(blackout),
            );

            await updateDocument(toValue(documentId), { markedFile: marked });
            downloadBlob(marked, markedPdfName(document.name));

            toast.add({
                title: t("export.annotatedPdfDone"),
                color: "success",
                icon: "i-lucide-check",
            });
        } catch (error) {
            logger.error(describeError(error), "Annotated PDF export failed");
            toast.add({
                title: t("export.failed"),
                color: "error",
                icon: "i-lucide-circle-alert",
            });
        } finally {
            isExportingPdf.value = false;
        }
    }

    return { exportAsPdf, isExportingPdf };
}
