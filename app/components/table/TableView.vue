<script lang="ts" setup>
/**
 * The redacted columns of a table, as a table: one row per record, the
 * detections marked in their cells as in the text review.
 *
 * Long tables go by pages, so a review of thousands of rows stays quick; a
 * click on a detection in the list turns to its sheet and page.
 */
import { useEventListener } from "@vueuse/core";
import type { DocumentView, ReviewTool } from "~/composables/useDocumentReview";
import type { DetectionState, StoredDetection, StoredDocument } from "~/types/storedDocument";
import type { TableCellPosition } from "~/utils/redactTable";

/** Rows per page: enough to scan, few enough to draw at once. */
const PAGE_SIZE = 100;

const props = defineProps<{
    document: StoredDocument;
    detections: StoredDetection[];
    view: DocumentView;
    blackout?: boolean;
    replacements: Record<string, string>;
    selectedId?: string;
    labels: string[];
    tool?: ReviewTool;
    markerLabel?: string;
}>();

const emit = defineEmits<{
    select: [id: string | undefined];
    setState: [id: string, state: DetectionState];
    setAllOccurrences: [text: string, state: DetectionState];
    relabel: [id: string, label: string];
    removeDetection: [id: string];
    annotate: [cell: TableCellPosition, start: number, end: number, text: string];
}>();

const { t } = useI18n();
const { entityName } = useEntityName();
const { getEntityColor } = useEntityColor();
const { nib, eraser } = useMarkerCursor(() => getEntityColor(props.markerLabel ?? "").solid);

const scroller = useTemplateRef<HTMLElement>("scroller");
const menu = useTemplateRef("menu");

const columns = computed(() => props.document.table?.columns ?? []);
const sheetNames = computed(() => [...new Set(columns.value.map((column) => column.sheet))]);
const activeSheet = ref<string>();
watchEffect(() => {
    if (!sheetNames.value.includes(activeSheet.value ?? "")) {
        activeSheet.value = sheetNames.value[0];
    }
});
const sheetItems = computed(() => sheetNames.value.map((name) => ({ label: name, value: name })));
const sheetColumns = computed(() => columns.value.filter((column) => column.sheet === activeSheet.value));

/** The detections of each cell, by sheet, row and column. */
const byCell = computed(() =>
    Map.groupBy(
        props.detections.filter((detection) => detection.cell),
        ({ cell }) => cellKey(cell?.sheet ?? "", cell?.row ?? 0, cell?.column ?? 0),
    ),
);

function detectionsOf(row: number, column: number): StoredDetection[] {
    return byCell.value.get(cellKey(activeSheet.value ?? "", row, column)) ?? [];
}

/** Show only the rows something was found in. */
const onlyFound = ref(false);
const rowCount = computed(() => sheetColumns.value[0]?.values.length ?? 0);
const rows = computed(() => {
    const all = Array.from({ length: rowCount.value }, (_, index) => index + 1);
    if (!onlyFound.value) {
        return all;
    }
    return all.filter((row) => sheetColumns.value.some((column) => detectionsOf(row, column.index).length));
});

const page = ref(1);
watch([activeSheet, onlyFound], () => {
    page.value = 1;
});
const pageRows = computed(() => rows.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE));

// The list can point at a detection anywhere in the table: turn to it first.
watch(
    () => props.selectedId,
    async (id) => {
        const cell = props.detections.find((detection) => detection.id === id)?.cell;
        if (!cell) {
            return;
        }
        activeSheet.value = cell.sheet;
        await nextTick();
        const index = rows.value.indexOf(cell.row);
        if (index >= 0) {
            page.value = Math.floor(index / PAGE_SIZE) + 1;
        }
        await nextTick();
        document.getElementById(`detection-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    },
);

useSelectionMark(
    scroller,
    () => props.selectedId,
    () => props.view === "editor",
    () => `${props.view}:${activeSheet.value}:${page.value}:${onlyFound.value}`,
);

useMarkSelection(
    scroller,
    () => [],
    () => props.view === "editor" && props.tool === "mark",
    (start, end, text, element) =>
        emit("annotate", cellOf(element), start, end, text),
    (element) => {
        const { row, column } = cellOf(element);
        const text = sheetColumns.value.find((entry) => entry.index === column)?.values[row - 1] ?? "";
        return { page: 1, start: 0, end: text.length, text, detections: [] };
    },
);

function cellOf(element: HTMLElement): TableCellPosition {
    return {
        sheet: activeSheet.value ?? "",
        row: Number(element.dataset.row),
        column: Number(element.dataset.column),
    };
}

/** A click on a detection selects it, or lets it go if it was selected. */
function onDetectionClick(detection: StoredDetection): void {
    if (props.tool === "erase") {
        emit("removeDetection", detection.id);
        return;
    }
    emit("select", detection.id === props.selectedId ? undefined : detection.id);
}

useEventListener(scroller, "click", (event: MouseEvent) => {
    const target = event.target as HTMLElement | null;
    if (props.selectedId && !target?.closest(".detection-mark")) {
        emit("select", undefined);
    }
});
</script>

<template>
    <div class="flex h-full min-h-0 flex-col overflow-hidden rounded-(--ui-radius) border border-default">
        <div class="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-default bg-muted px-4 py-2">
            <UTabs
                v-if="sheetNames.length > 1"
                v-model="activeSheet"
                :items="sheetItems"
                :content="false"
                size="xs"
            />
            <USwitch v-model="onlyFound" size="sm" :label="t('table.review.onlyFound')" />
            <span class="ms-auto text-xs text-muted tabular-nums">
                {{ t("table.review.rows", { count: rows.length }) }}
            </span>
        </div>

        <div
            ref="scroller"
            class="min-h-0 flex-1 overflow-auto bg-default"
            :style="props.view === 'editor' && props.tool === 'mark' ? { cursor: nib } : undefined"
        >
            <table class="w-full border-separate border-spacing-0 text-sm">
                <thead class="sticky top-0 z-10 bg-elevated">
                    <tr>
                        <th
                            class="w-12 border-b border-default px-3 py-2 text-end text-meta font-medium text-dimmed"
                            :aria-label="t('table.review.row')"
                        >
                            #
                        </th>
                        <th
                            v-for="column in sheetColumns"
                            :key="column.index"
                            class="min-w-48 border-b border-l border-default px-3 py-2 text-start align-bottom"
                        >
                            <span class="block truncate font-semibold text-highlighted" :title="column.header">
                                {{ column.header || t("table.setup.untitled") }}
                            </span>
                            <span class="mt-0.5 flex items-center gap-1.5 text-xs font-normal text-muted">
                                <template v-if="column.entity">
                                    <EntityDot :label="column.entity" />
                                    {{ t("table.review.wholeAs", { entity: entityName(column.entity) }) }}
                                </template>
                                <template v-else>
                                    <UIcon name="i-lucide-text-search" class="size-3.5" />
                                    {{ t("table.setup.freeText") }}
                                </template>
                            </span>
                        </th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="row in pageRows" :key="row" class="align-top hover:bg-muted/50">
                        <td class="border-b border-default px-3 py-2 text-end text-xs text-dimmed tabular-nums">
                            {{ row + 1 }}
                        </td>
                        <td
                            v-for="column in sheetColumns"
                            :key="column.index"
                            class="border-b border-l border-default px-3 py-2 leading-relaxed"
                            data-page-start="0"
                            :data-row="row"
                            :data-column="column.index"
                        >
                            <TableCell
                                :text="column.values[row - 1] ?? ''"
                                :detections="detectionsOf(row, column.index)"
                                :view="props.view"
                                :blackout="props.blackout"
                                :replacements="props.replacements"
                                :tool="props.tool"
                                :nib="nib"
                                :eraser="eraser"
                                @select="onDetectionClick"
                                @menu="(event, detection) => menu?.openAt(event, detection)"
                            />
                        </td>
                    </tr>
                </tbody>
            </table>
            <p v-if="rows.length === 0" class="p-10 text-center text-sm text-muted">
                {{ t("table.review.noRows") }}
            </p>
        </div>

        <div
            v-if="rows.length > PAGE_SIZE"
            class="flex items-center justify-center border-t border-default bg-muted px-4 py-2"
        >
            <UPagination v-model:page="page" :total="rows.length" :items-per-page="PAGE_SIZE" size="sm" />
        </div>
    </div>

    <ReviewDetectionMenu
        ref="menu"
        :labels="props.labels"
        @relabel="(id, label) => emit('relabel', id, label)"
        @set-state="(id, state) => emit('setState', id, state)"
        @set-all-occurrences="(text, state) => emit('setAllOccurrences', text, state)"
        @remove-detection="(id) => emit('removeDetection', id)"
    />
</template>
