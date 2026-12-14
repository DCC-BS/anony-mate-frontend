import { db } from "~/stores/db";
import { Cmds, EditDetectionsCommand } from "~/types/commands";
import type { StoredDetection } from "~/types/storedDocument";

/**
 * Applies detection edits, and lets them be taken back.
 *
 * Every edit runs through the command bus so the history from
 * `@dcc-bs/event-system.bs.js` can reverse it. The caller says what the rows
 * were and what they should become; working out the difference, writing it and
 * renumbering afterwards happens here.
 *
 * @param documentId - Document whose detections are being edited.
 */
export function useDetectionCommands(documentId: MaybeRefOrGetter<string>) {
    const { executeCommand, onCommand } = useCommandBus();

    onCommand<EditDetectionsCommand>(Cmds.EditDetections, async (command) => {
        const keep = new Set(command.after.map((row) => row.id));
        const gone = command.before
            .map((row) => row.id)
            .filter((id) => !keep.has(id));

        await db.transaction("rw", db.detections, async () => {
            await db.detections.bulkDelete(gone);
            await db.detections.bulkPut(command.after.map(plain));
            await renumber(command.documentId, command.labels);
        });
    });

    /** Records an edit, and puts it on the history so it can be undone. */
    function edit(before: StoredDetection[], after: StoredDetection[]) {
        return executeCommand(
            new EditDetectionsCommand(toValue(documentId), before, after),
        );
    }

    return { edit };
}

/**
 * A row as IndexedDB can store it.
 *
 * A command that has been through the history comes back wrapped in Vue's deep
 * reactivity, and a proxy cannot be structured-cloned. Copying the top row
 * drops the wrapper around the row, but a detection that carries boxes nests
 * objects of its own, and those stay proxies of theirs — so the copy goes all
 * the way down, over plain values only, which is what a row is.
 */
function plain(detection: StoredDetection): StoredDetection {
    return JSON.parse(JSON.stringify(toRaw(detection))) as StoredDetection;
}

/**
 * Renumbers the given labels' detections in document order.
 *
 * A detection's number is its place among its kind, so it is derived from the
 * whole set rather than stored when the row is written.
 */
async function renumber(documentId: string, labels: string[]): Promise<void> {
    const rows = await db.detections
        .where("documentId")
        .equals(documentId)
        .toArray();
    const byLabel = Map.groupBy(rows, (row) => row.label);

    // numberEntities sorts by position and returns whole rows, so its result
    // is what goes back — pairing it with the unsorted read by index would
    // write each row's numbers onto a different row.
    const moved = labels.flatMap((label) => {
        const group = byLabel.get(label) ?? [];
        const before = new Map(group.map((row) => [row.id, row]));
        return numberEntities(group).filter((row) => {
            const old = before.get(row.id);
            return (
                old?.occurrenceIndex !== row.occurrenceIndex ||
                old?.subjectIndex !== row.subjectIndex
            );
        });
    });
    if (moved.length) {
        await db.detections.bulkPut(moved as StoredDetection[]);
    }
}
