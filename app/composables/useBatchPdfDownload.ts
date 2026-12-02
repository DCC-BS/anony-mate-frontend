import JSZip from "jszip";
import { db } from "~/stores/db";
import type { StoredDocument } from "~/types/storedDocument";
import { downloadBlob } from "~/utils/downloadBlob";
import { markedPdfName } from "~/utils/uploadTypes";

/**
 * Downloads several documents' marked PDFs at once, from the document list.
 *
 * A PDF review is written from what is stored of it, exactly as its review
 * page would write it with the default placeholders. One document comes as its
 * PDF, several as one ZIP, since browsers block a burst of single downloads.
 *
 * @returns The download action and whether it is running.
 */
export function useBatchPdfDownload() {
    const { t } = useI18n();
    const toast = useToast();
    const logger = useLogger();
    const { annotatePdf } = usePdfAnnotation();
    const { replacements } = useEntityGroups();

    const isDownloading = ref(false);

    /** The marked PDF of one document, written fresh from its review. */
    async function markedPdfOf(document: StoredDocument): Promise<Blob> {
        if (document.pdfReview && document.file) {
            // The review drops what lies below its confidence, so the export
            // does as well.
            const threshold = document.reviewThreshold ?? document.threshold;
            const detections = (
                await db.detections
                    .where("documentId")
                    .equals(document.id)
                    .toArray()
            ).filter((detection) => detection.confidence >= threshold);

            return annotatePdf(
                document.file,
                document.name,
                detections,
                replacements.value,
                false,
            );
        }
        if (document.markedFile) {
            return document.markedFile;
        }
        throw new Error(`Document ${document.id} has no PDF to download`);
    }

    /**
     * @param ids - The documents to download; those without a PDF are skipped.
     */
    async function downloadPdfs(ids: string[]): Promise<void> {
        const documents = (await db.documents.bulkGet(ids)).filter(
            (document): document is StoredDocument =>
                document !== undefined && isDownloadablePdf(document),
        );
        if (documents.length === 0) {
            return;
        }

        isDownloading.value = true;
        const files: { name: string; content: Blob }[] = [];
        const failed: string[] = [];
        try {
            // One after another: each is a job in the API's queue anyway.
            for (const document of documents) {
                try {
                    const content = await markedPdfOf(document);
                    // Deleted while it waited its turn: its detections are
                    // gone, so the file would leave unredacted.
                    if (!(await db.documents.get(document.id))) {
                        failed.push(document.name);
                        continue;
                    }
                    files.push({ name: markedPdfName(document.name), content });
                } catch (error) {
                    logger.error(
                        describeError(error),
                        "Batch PDF export failed for a document",
                    );
                    failed.push(document.name);
                }
            }

            const [single] = files;
            if (files.length === 1 && single) {
                downloadBlob(single.content, single.name);
            } else if (files.length > 1) {
                const zip = new JSZip();
                const names = uniqueFileNames(files.map((file) => file.name));
                for (const [index, file] of files.entries()) {
                    zip.file(names[index] ?? file.name, file.content);
                }
                const date = new Date().toISOString().slice(0, 10);
                downloadBlob(
                    await zip.generateAsync({ type: "blob" }),
                    `anonymate-markiert-${date}.zip`,
                );
            }

            if (failed.length > 0) {
                toast.add({
                    title: t("documents.batch.partlyFailed", {
                        count: failed.length,
                    }),
                    description: failed.join(", "),
                    color: "warning",
                    icon: "i-lucide-circle-alert",
                });
            } else {
                toast.add({
                    title: t(
                        "documents.batch.done",
                        { count: files.length },
                        files.length,
                    ),
                    color: "success",
                    icon: "i-lucide-check",
                });
            }
        } catch (error) {
            // Writing the ZIP failed after the documents were done.
            logger.error(describeError(error), "Batch PDF download failed");
            toast.add({
                title: t("documents.batch.failed"),
                color: "error",
                icon: "i-lucide-circle-x",
            });
        } finally {
            isDownloading.value = false;
        }
    }

    return { downloadPdfs, isDownloading };
}
