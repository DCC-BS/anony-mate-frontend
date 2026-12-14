import { beforeEach, describe, expect, it } from "vitest";
import type {
    PdfAnnotationsResult,
    TableRedactResult,
} from "#shared/types/redactTypes";
import { db } from "~/stores/db";
import { getDocumentService } from "./documentService";

describe("replaceMarks", () => {
    beforeEach(async () => {
        await db.detections.clear();
        await db.documents.clear();
    });

    const documentId = "doc-1";

    /** A person, a place, then the person again — in the order found. */
    const result: PdfAnnotationsResult = {
        annotations: [
            {
                id: "d1",
                label: "person",
                text: "Hildegard Zwyssig",
                confidence: 0.97,
                boxes: [
                    { page: 1, left: 60, top: 100, right: 180, bottom: 112 },
                    { page: 1, left: 60, top: 118, right: 150, bottom: 130 },
                ],
            },
            {
                id: "d2",
                label: "ort",
                text: "Riehen",
                confidence: 0.9,
                boxes: [
                    { page: 1, left: 200, top: 100, right: 240, bottom: 112 },
                ],
            },
            {
                id: "d3",
                label: "person",
                text: "Hildegard Zwyssig",
                confidence: 0.9,
                boxes: [
                    { page: 2, left: 60, top: 300, right: 180, bottom: 312 },
                ],
            },
        ],
        page_sizes: { 1: [595, 842], 2: [595, 842] },
    };

    it("stores one row per mark, redacted, with its boxes", async () => {
        const { replaceMarks } = getDocumentService();

        const count = await replaceMarks(documentId, result);

        expect(count).toBe(3);
        const rows = await db.detections
            .where("documentId")
            .equals(documentId)
            .sortBy("start");
        expect(rows.map((row) => row.text)).toEqual([
            "Hildegard Zwyssig",
            "Riehen",
            "Hildegard Zwyssig",
        ]);
        expect(rows.every((row) => row.state === "redacted")).toBe(true);
        expect(rows[0]?.boxes).toHaveLength(2);
        expect(rows[0]?.boxes?.[1]).toEqual({
            page: 1,
            left: 60,
            top: 118,
            right: 150,
            bottom: 130,
        });
    });

    it("gives every mention of the same text the same subject number", async () => {
        const { replaceMarks } = getDocumentService();
        await replaceMarks(documentId, result);

        const rows = await db.detections
            .where("documentId")
            .equals(documentId)
            .toArray();
        const people = rows.filter((row) => row.label === "person");
        const places = rows.filter((row) => row.label === "ort");

        expect(new Set(people.map((row) => row.subjectIndex))).toHaveLength(1);
        expect(places[0]?.subjectIndex).toBe(2);
    });

    it("keeps each mark's own id for the export to name the annotation", async () => {
        const { replaceMarks } = getDocumentService();
        await replaceMarks(documentId, result);

        const rows = await db.detections
            .where("documentId")
            .equals(documentId)
            .toArray();
        expect(rows.map((row) => row.id).sort()).toEqual(
            ["doc-1:person:0", "doc-1:person:2", "doc-1:ort:1"].sort(),
        );
    });

    it("replaces a previous run's marks wholesale", async () => {
        const { replaceMarks } = getDocumentService();
        await replaceMarks(documentId, result);

        const count = await replaceMarks(documentId, {
            annotations: [],
            page_sizes: {},
        });

        expect(count).toBe(0);
        expect(
            await db.detections.where("documentId").equals(documentId).count(),
        ).toBe(0);
    });
});

describe("replaceTableDetections", () => {
    beforeEach(async () => {
        await db.detections.clear();
    });

    const documentId = "table-1";

    /** Two whole columns of one row (first and last name), and a note naming a person twice. */
    const result: TableRedactResult = {
        columns: [
            {
                sheet: "CSV",
                index: 0,
                header: "Vorname",
                entity: "person",
                values: ["Hans", "Anna"],
            },
            {
                sheet: "CSV",
                index: 1,
                header: "Nachname",
                entity: "person",
                values: ["Frei", "Wolf"],
            },
            {
                sheet: "CSV",
                index: 2,
                header: "Notiz",
                entity: null,
                values: ["Anruf von Laura Meier", "Laura Meier, Basel"],
            },
        ],
        entities: [
            {
                id: "a",
                sheet: "CSV",
                row: 2,
                column: 2,
                label: "person",
                text: "Laura Meier",
                start: 0,
                end: 11,
                confidence: 0.9,
            },
            {
                id: "b",
                sheet: "CSV",
                row: 2,
                column: 2,
                label: "ort",
                text: "Basel",
                start: 13,
                end: 18,
                confidence: 0.9,
            },
            {
                id: "c",
                sheet: "CSV",
                row: 1,
                column: 2,
                label: "person",
                text: "Laura Meier",
                start: 10,
                end: 21,
                confidence: 0.9,
            },
            {
                id: "d",
                sheet: "CSV",
                row: 2,
                column: 1,
                label: "person",
                text: "Wolf",
                start: 0,
                end: 4,
                confidence: 1,
            },
            {
                id: "e",
                sheet: "CSV",
                row: 1,
                column: 0,
                label: "person",
                text: "Hans",
                start: 0,
                end: 4,
                confidence: 1,
            },
            {
                id: "f",
                sheet: "CSV",
                row: 1,
                column: 1,
                label: "person",
                text: "Frei",
                start: 0,
                end: 4,
                confidence: 1,
            },
            {
                id: "g",
                sheet: "CSV",
                row: 2,
                column: 0,
                label: "person",
                text: "Anna",
                start: 0,
                end: 4,
                confidence: 1,
            },
        ],
    };

    async function stored() {
        const rows = await db.detections
            .where("documentId")
            .equals(documentId)
            .toArray();
        return Object.fromEntries(
            rows.map((row) => [
                `${row.cell?.row}:${row.cell?.column}:${row.text}`,
                row.subjectIndex,
            ]),
        );
    }

    it("numbers a row's whole cells as one record, before the free text", async () => {
        await getDocumentService().replaceTableDetections(documentId, result);

        expect(await stored()).toEqual({
            "1:0:Hans": 1,
            "1:1:Frei": 1,
            "2:0:Anna": 2,
            "2:1:Wolf": 2,
            "1:2:Laura Meier": 3,
            "2:2:Laura Meier": 3,
            "2:2:Basel": 1,
        });
    });

    it("leaves blacklisted words in free text but not in a column the reader declared", async () => {
        await getDocumentService().replaceTableDetections(documentId, result, [
            "laura",
            "hans",
        ]);

        expect(Object.keys(await stored()).sort()).toEqual([
            "1:0:Hans",
            "1:1:Frei",
            "2:0:Anna",
            "2:1:Wolf",
            "2:2:Basel",
        ]);
    });
});
