import type { StoredDetection } from "~/types/storedDocument";
import { writeAnnotatedPdf } from "~/utils/redactDocument";
import { replacementFor } from "~/utils/replacementText";

/**
 * Writes a PDF review's answer onto its original, as an annotated PDF.
 *
 * What is sent is exactly what the review decided: the marks the reader kept,
 * each named by its id, the placeholder written in where the redaction style
 * is a placeholder. The API marks the areas for an editor such as Kofax Power
 * PDF to apply; nothing here removes anything.
 *
 * @returns The function that writes one document.
 */
export function usePdfAnnotation() {
    const { entityName } = useEntityName();

    /**
     * @param file - The original PDF.
     * @param name - Its file name.
     * @param detections - The detections the review shows.
     * @param templates - Replacement template per entity type.
     * @param blackout - Write the areas plain, rather than with their placeholder.
     * @returns The annotated PDF.
     */
    async function annotatePdf(
        file: Blob,
        name: string,
        detections: StoredDetection[],
        templates: Record<string, string>,
        blackout: boolean,
    ): Promise<Blob> {
        const annotations = detections
            .filter((detection) => detection.state === "redacted")
            .map((detection) => ({
                id: detection.id,
                label: detection.label,
                confidence: detection.confidence,
                text: detection.text,
                boxes: detection.boxes ?? [],
                overlay:
                    blackout || !detection.text
                        ? null
                        : replacementFor(
                              detection,
                              templates[detection.label] ?? "",
                              entityName(detection.label),
                          ),
            }));

        return writeAnnotatedPdf(file, name, annotations, () => {});
    }

    return { annotatePdf };
}
