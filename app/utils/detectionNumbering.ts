import type { Entity } from "#shared/types/redactTypes";

export interface NumberedEntity extends Entity {
    /** Position among all detections of the label, 1-based. */
    occurrenceIndex: number;
    /** Number of the distinct value within the label, 1-based. */
    subjectIndex: number;
}

/** Where a detection stands in a table, as far as its numbers go. */
interface CellPosition {
    sheet: string;
    row: number;
    column: number;
    /** The cell is one entity as a whole: its column was given an entity type. */
    whole?: boolean;
}

type Numberable = Entity & { cell?: CellPosition };

/**
 * Reading order: by offset in a text; in a table, the cells replaced whole
 * first — so a column given an entity type counts its rows 1 to n — then
 * cell by cell, row by row.
 */
function byPosition(a: Numberable, b: Numberable): number {
    if (a.cell && b.cell) {
        return (
            Number(!a.cell.whole) - Number(!b.cell.whole) ||
            a.cell.sheet.localeCompare(b.cell.sheet) ||
            a.cell.row - b.cell.row ||
            a.cell.column - b.cell.column ||
            a.start - b.start
        );
    }
    return a.start - b.start;
}

/**
 * What makes two detections the same subject: their text, whatever its case.
 * In a table, the cells replaced whole are one subject per row: a row is one
 * record, so its first and last name are one person, Person-1 in both.
 */
function subjectOf(entity: Numberable): string {
    const { cell } = entity;
    return cell?.whole
        ? `row:${cell.sheet}:${cell.row}`
        : entity.text.trim().toLowerCase();
}

/**
 * Numbers a label's detections twice: once by occurrence, once by distinct
 * value. Repeated mentions of the same text share a subject number, so a
 * person keeps one number throughout the document.
 *
 * @param entities - The label's detections, in any order.
 * @returns The detections in reading order, each with both numbers.
 */
export function numberEntities<T extends Numberable>(
    entities: T[],
): (T & NumberedEntity)[] {
    const subjectNumbers = new Map<string, number>();

    return [...entities].sort(byPosition).map((entity, index) => {
        const key = subjectOf(entity);
        if (!subjectNumbers.has(key)) {
            subjectNumbers.set(key, subjectNumbers.size + 1);
        }
        return {
            ...entity,
            occurrenceIndex: index + 1,
            subjectIndex: subjectNumbers.get(key) as number,
        };
    });
}
