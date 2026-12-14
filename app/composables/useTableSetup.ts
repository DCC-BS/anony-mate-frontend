import type { TableColumnChoice } from "#shared/types/redactTypes";
import type { StoredDocument } from "~/types/storedDocument";

/** How a picked column is redacted: as free text, or whole as one entity type. */
export const FREE_TEXT = "*";

/** One picked column's key, by sheet and position. */
function keyOf(sheet: string, index: number): string {
    return `${sheet}\u0000${index}`;
}

/**
 * The reader's choice of columns for a table, before it is redacted.
 *
 * Nothing is picked for the reader: a table's headers say what its columns
 * hold, and only the reader can vouch for that. A column once picked is free
 * text — scanned for the document's entity types — until the reader says it
 * is one entity type throughout.
 *
 * @param document - The table document, read and waiting for its columns.
 * @returns The choice, and how to change and submit it.
 */
export function useTableSetup(
    document: MaybeRefOrGetter<StoredDocument | undefined>,
) {
    const { updateDocument } = getDocumentService();
    const { pump } = useDocumentQueue();

    const table = computed(() => toValue(document)?.table);

    /** Mode per picked column: `FREE_TEXT` or the entity type's label. */
    const modes = ref(new Map<string, string>());

    // Taken from the document once per layout, so reopening the setup shows
    // the columns picked before, and a file read again with another separator
    // starts afresh — its columns are not the ones that were picked.
    watch(
        () =>
            table.value &&
            `${table.value.delimiter}:${table.value.sheets.map((sheet) => `${sheet.name}:${sheet.columns.length}`).join("|")}`,
        () => {
            modes.value = new Map(
                (table.value?.picked ?? []).map((choice) => [
                    keyOf(choice.sheet, choice.index),
                    choice.entity ?? FREE_TEXT,
                ]),
            );
        },
        { immediate: true },
    );

    /** The picked columns, in sheet and column order. */
    const picked = computed<TableColumnChoice[]>(() =>
        (table.value?.sheets ?? []).flatMap((sheet) =>
            sheet.columns.flatMap((column) => {
                const mode = modes.value.get(keyOf(sheet.name, column.index));
                return mode === undefined
                    ? []
                    : [
                          {
                              sheet: sheet.name,
                              index: column.index,
                              entity: mode === FREE_TEXT ? null : mode,
                          },
                      ];
            }),
        ),
    );

    function modeOf(sheet: string, index: number): string | undefined {
        return modes.value.get(keyOf(sheet, index));
    }

    /** Picks a column, or lets it go; a newly picked column is free text. */
    function toggle(sheet: string, index: number, on: boolean): void {
        const next = new Map(modes.value);
        if (on) {
            next.set(
                keyOf(sheet, index),
                next.get(keyOf(sheet, index)) ?? FREE_TEXT,
            );
        } else {
            next.delete(keyOf(sheet, index));
        }
        modes.value = next;
    }

    /** Picks every column of a sheet, or none. */
    function toggleSheet(sheet: string, on: boolean): void {
        const columns =
            table.value?.sheets.find((entry) => entry.name === sheet)
                ?.columns ?? [];
        for (const column of columns) {
            toggle(sheet, column.index, on);
        }
    }

    /** Sets how a picked column is redacted. */
    function setMode(sheet: string, index: number, mode: string): void {
        modes.value = new Map(modes.value).set(keyOf(sheet, index), mode);
    }

    /** Queues the table to be redacted with the picked columns. */
    async function start(): Promise<void> {
        const id = toValue(document)?.id;
        if (!id || !table.value || picked.value.length === 0) {
            return;
        }
        await updateDocument(id, {
            status: "staged",
            errorMessage: undefined,
            table: { ...toRaw(table.value), picked: picked.value },
        });
        void pump();
    }

    /** Has a CSV read again with another separator. */
    async function changeDelimiter(delimiter: string): Promise<void> {
        const id = toValue(document)?.id;
        if (!id || !table.value || delimiter === table.value.delimiter) {
            return;
        }
        await updateDocument(id, {
            status: "staged",
            table: {
                ...toRaw(table.value),
                delimiter,
                picked: [],
                columns: [],
            },
        });
        void pump();
    }

    return {
        table,
        picked,
        modeOf,
        toggle,
        toggleSheet,
        setMode,
        start,
        changeDelimiter,
    };
}
