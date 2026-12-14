import { v4 as uuidv4 } from "uuid";
import type {
    PdfAnnotationsResult,
    TableRedactResult,
} from "#shared/types/redactTypes";
import { db } from "~/stores/db";
import {
    type NewDocument,
    type StoredDetection,
    StoredDetectionSchema,
    type StoredDocument,
    StoredDocumentSchema,
} from "~/types/storedDocument";
import { detectionId } from "~/utils/detectionId";
import { numberEntities } from "~/utils/detectionNumbering";

/**
 * Persistence layer for documents and detections on top of IndexedDB.
 *
 * @returns The document service operations.
 */
export function getDocumentService() {
    /**
     * Lists all stored documents, newest first.
     */
    function getDocuments(): Promise<StoredDocument[]> {
        return db.documents.orderBy("createdAt").reverse().toArray();
    }

    /**
     * Looks up a single document.
     */
    function getDocument(id: string): Promise<StoredDocument | undefined> {
        return db.documents.get(id);
    }

    /**
     * Queues a document for processing.
     *
     * @param document - Fields to store; id and timestamps are generated.
     * @returns The stored document.
     */
    async function addDocument(document: NewDocument): Promise<StoredDocument> {
        const now = new Date();
        const newDocument = StoredDocumentSchema.parse({
            ...document,
            id: uuidv4(),
            createdAt: now,
            updatedAt: now,
        });

        await db.documents.add(newDocument);
        return newDocument;
    }

    /**
     * Applies a partial update and refreshes `updatedAt`.
     */
    async function updateDocument(
        id: string,
        updates: Partial<StoredDocument>,
    ): Promise<void> {
        // `.partial()` keeps the schema defaults, so parsing an update would
        // add `text: ""` and `blacklist: []` for the fields it does not carry
        // and overwrite the stored values. Keep only the fields passed in.
        const validated = StoredDocumentSchema.partial().parse(updates);
        const changed = Object.fromEntries(
            Object.entries(validated).filter(([key]) => key in updates),
        );

        await db.documents.update(id, { ...changed, updatedAt: new Date() });
    }

    /**
     * Deletes a document together with its detections.
     */
    async function deleteDocument(id: string): Promise<void> {
        await db.transaction("rw", [db.documents, db.detections], async () => {
            await db.detections.where("documentId").equals(id).delete();
            await db.documents.delete(id);
        });
    }

    /**
     * Lists the detections of a document.
     */
    function getDetections(documentId: string): Promise<StoredDetection[]> {
        return db.detections.where("documentId").equals(documentId).toArray();
    }

    /**
     * Replaces the detections of a document with a fresh redaction result.
     *
     * Blacklisted matches are dropped here rather than server-side, so a term
     * added to the never-redact list takes effect without asking the API again.
     */
    async function replaceDetections(
        documentId: string,
        entities: Record<string, Entity[]>,
        blacklist: string[] = [],
    ): Promise<number> {
        const terms = blacklist
            .map((term) => term.trim().toLowerCase())
            .filter(Boolean);
        const isBlacklisted = (entity: Entity) =>
            terms.some((term) => entity.text.toLowerCase().includes(term));

        const detections = Object.entries(entities).flatMap(([label, items]) =>
            // Tidy and filter first: a dropped span must not consume a number.
            numberEntities(
                items
                    .filter((entity) => !isBlacklisted(entity))
                    .flatMap((entity) => tidyEntitySpan(entity) ?? []),
            ).map((entity) =>
                StoredDetectionSchema.parse({
                    id: detectionId(documentId, label, entity.start),
                    documentId,
                    label,
                    occurrenceIndex: entity.occurrenceIndex,
                    subjectIndex: entity.subjectIndex,
                    text: entity.text,
                    start: entity.start,
                    end: entity.end,
                    confidence: entity.confidence,
                    state: "redacted",
                }),
            ),
        );

        await db.transaction("rw", db.detections, async () => {
            await db.detections.where("documentId").equals(documentId).delete();
            await db.detections.bulkAdd(detections);
        });

        return detections.length;
    }

    /**
     * Replaces the detections of a PDF review document with the marks the
     * API found on it.
     *
     * The id is the mark's own, so the row stays the same mark across
     * un-redacting and export: the exported annotation carries it as its
     * /NM. `start`/`end` are synthetic offsets — one mark per position in
     * the API's first-seen order — and carry only the order, which
     * `numberEntities` numbers the marks by.
     */
    async function replaceMarks(
        documentId: string,
        result: PdfAnnotationsResult,
    ): Promise<number> {
        // Numbered over the whole list in the API's first-seen order, so a
        // mark's occurrence and subject numbers agree with what a reader
        // counts on the pages, whatever label each mark carries.
        const numbered = numberEntities(
            result.annotations.map((annotation, index) => ({
                id: annotation.id,
                text: annotation.text,
                label: annotation.label,
                start: index,
                end: index + 1,
                confidence: annotation.confidence,
            })),
        );

        const marks = numbered.map((entity) =>
            StoredDetectionSchema.parse({
                id: detectionId(documentId, entity.label, entity.start),
                documentId,
                label: entity.label,
                occurrenceIndex: entity.occurrenceIndex,
                subjectIndex: entity.subjectIndex,
                text: entity.text,
                start: entity.start,
                end: entity.end,
                confidence: entity.confidence,
                state: "redacted",
                boxes: result.annotations.find(
                    (annotation) => annotation.id === entity.id,
                )?.boxes,
            }),
        );

        await db.transaction("rw", db.detections, async () => {
            await db.detections.where("documentId").equals(documentId).delete();
            await db.detections.bulkAdd(marks);
        });

        return marks.length;
    }

    /**
     * Replaces the detections of a table review with what the API found in
     * the picked columns.
     *
     * A detection keeps its cell, its offsets counting within the cell's text.
     * The blacklist applies to the free-text columns only: a column given an
     * entity type was declared that entity, value by value, by the reader.
     */
    async function replaceTableDetections(
        documentId: string,
        result: TableRedactResult,
        blacklist: string[] = [],
    ): Promise<number> {
        const terms = blacklist
            .map((term) => term.trim().toLowerCase())
            .filter(Boolean);
        const whole = new Set(
            result.columns
                .filter((column) => column.entity !== null)
                .map((column) => `${column.sheet}:${column.index}`),
        );

        const entities = result.entities.map((entity) => ({
            ...entity,
            cell: {
                sheet: entity.sheet,
                row: entity.row,
                column: entity.column,
                whole: whole.has(`${entity.sheet}:${entity.column}`),
            },
        }));
        const kept = entities.filter(
            ({ cell, text }) =>
                cell.whole ||
                !terms.some((term) => text.toLowerCase().includes(term)),
        );

        const labels = Map.groupBy(kept, (entity) => entity.label);
        const detections = [...labels.values()].flatMap((items) =>
            numberEntities(items).map((entity) =>
                StoredDetectionSchema.parse({
                    id: detectionId(
                        documentId,
                        entity.label,
                        entity.start,
                        entity.cell,
                    ),
                    documentId,
                    label: entity.label,
                    occurrenceIndex: entity.occurrenceIndex,
                    subjectIndex: entity.subjectIndex,
                    text: entity.text,
                    start: entity.start,
                    end: entity.end,
                    confidence: entity.confidence,
                    state: "redacted",
                    cell: entity.cell,
                }),
            ),
        );

        await db.transaction("rw", db.detections, async () => {
            await db.detections.where("documentId").equals(documentId).delete();
            await db.detections.bulkAdd(detections);
        });

        return detections.length;
    }

    /**
     * Deletes documents untouched for longer than the retention period.
     *
     * @returns How many documents were removed.
     */
    async function cleanupOldDocuments(): Promise<number> {
        const threshold = retentionThreshold(
            useRuntimeConfig().public.documentRetentionDays,
        );
        const stale = await db.documents
            .where("updatedAt")
            .below(threshold)
            .toArray();

        let removed = 0;
        for (const { id } of stale) {
            // Checked again where it is deleted: a document changed since the
            // query above, by a recompute for one, is no longer stale.
            const deleted = await db.transaction(
                "rw",
                [db.documents, db.detections],
                async () => {
                    const current = await db.documents.get(id);
                    if (!current || current.updatedAt >= threshold) {
                        return false;
                    }
                    await deleteDocument(id);
                    return true;
                },
            );
            if (deleted) {
                removed += 1;
            }
        }

        return removed;
    }

    return {
        getDocuments,
        getDocument,
        addDocument,
        updateDocument,
        deleteDocument,
        getDetections,
        replaceDetections,
        replaceMarks,
        replaceTableDetections,
        cleanupOldDocuments,
    };
}
