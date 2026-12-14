import type { StoredDetection } from "~/types/storedDocument";

const NONE: StoredDetection[] = [];

function drawnSame(a: StoredDetection, b: StoredDetection): boolean {
    return (
        a.id === b.id &&
        a.state === b.state &&
        a.label === b.label &&
        a.text === b.text &&
        a.start === b.start &&
        a.end === b.end &&
        a.confidence === b.confidence &&
        a.occurrenceIndex === b.occurrenceIndex &&
        a.subjectIndex === b.subjectIndex
    );
}

/**
 * The detections of each table cell. A cell keeps its list while its
 * detections are unchanged, so an edit redraws only the cells it touched.
 */
export function useCellDetections(
    detections: MaybeRefOrGetter<StoredDetection[]>,
) {
    let previous = new Map<string, StoredDetection[]>();

    const byCell = computed(() => {
        const next = Map.groupBy(
            toValue(detections)
                .map((detection) => toRaw(detection))
                .filter((detection) => detection.cell),
            ({ cell }) =>
                cellKey(cell?.sheet ?? "", cell?.row ?? 0, cell?.column ?? 0),
        );
        for (const [key, list] of next) {
            const old = previous.get(key);
            if (
                old?.length === list.length &&
                old.every((detection, index) =>
                    drawnSame(detection, list[index] as StoredDetection),
                )
            ) {
                next.set(key, old);
            }
        }
        previous = next;
        return next;
    });

    function detectionsOf(
        sheet: string,
        row: number,
        column: number,
    ): StoredDetection[] {
        return byCell.value.get(cellKey(sheet, row, column)) ?? NONE;
    }

    return { detectionsOf };
}
