<script lang="ts" setup>
/**
 * The review of a table: editor and preview as in the text review, the
 * columns to change, and the export into the table file.
 */
import type { DocumentView, ReviewTool } from "~/composables/useDocumentReview";
import type { TableExportFormat } from "~/utils/redactTable";

const props = defineProps<{
    /** The document under review, to step from to its neighbours. */
    documentId: string;
    name: string;
    counts: { total: number; redacted: number; unredacted: number };
    /** While the table is out at the API or its file is being written. */
    busy?: boolean;
    exporting?: boolean;
    labels: string[];
}>();

const emit = defineEmits<{
    editColumns: [];
    export: [format: TableExportFormat];
}>();

const view = defineModel<DocumentView>("view", { default: "editor" });
const blackout = defineModel<boolean>("blackout", { default: false });
const tool = defineModel<ReviewTool>("tool", { default: "select" });
const markerLabel = defineModel<string>("markerLabel", { default: "" });

const { t } = useI18n();
const { canUndo, canRedo, undo, redo } = useCommandHistory();

const viewItems = computed(() =>
    (["editor", "preview"] as const).map((value) => ({
        label: t(`review.view.${value}`),
        value,
        icon: value === "editor" ? "i-lucide-pen-line" : "i-lucide-eye"
    }))
);

/** The file's own suffix, which the export into its own format keeps; a legacy .xls becomes .xlsx. */
const ownSuffix = computed(() => {
    const suffix = props.name.match(/\.[^.]+$/)?.[0]?.toLowerCase() ?? "";
    return suffix === ".xls" ? ".xlsx" : suffix;
});

const formats = computed(() => [
    {
        format: "original",
        icon: "i-lucide-sheet",
        label: t("table.export.original", { suffix: ownSuffix.value })
    },
    ...(ownSuffix.value === ".csv"
        ? []
        : [{ format: "csv", icon: "i-lucide-file-spreadsheet", label: t("table.export.csv") }])
]);
</script>

<template>
    <!-- Laid out as ReviewHeader: the tabs in the middle, controls to the sides. -->
    <div class="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
        <div class="flex min-w-0 items-center gap-2 lg:pe-[calc(var(--width-workspace-nav)/2)]">
            <ReviewDocumentTitle :document-id="props.documentId" :name="props.name">
                {{ t("review.found", { count: props.counts.total }) }}
                · {{ t("review.redactedCount", { count: props.counts.redacted }) }}
            </ReviewDocumentTitle>
        </div>
        <div class="flex items-center lg:translate-x-[calc(var(--width-workspace-nav)/-2)]">
            <UTabs v-model="view" :items="viewItems" :content="false" />
        </div>
        <div class="flex items-center justify-end gap-2">
            <ReviewRedactionStyle
                v-if="view === 'preview'"
                v-model="blackout"
                class="whitespace-nowrap"
            />
            <template v-else>
                <UndoRedoButtons
                    :can-undo="canUndo"
                    :can-redo="canRedo"
                    @undo="undo"
                    @redo="redo"
                />
                <ReviewMarkerControls
                    v-model:tool="tool"
                    v-model:marker-label="markerLabel"
                    :labels="props.labels"
                />
            </template>
            <UButton
                variant="soft"
                color="neutral"
                icon="i-lucide-columns-3"
                :disabled="props.busy"
                @click="emit('editColumns')"
            >
                {{ t("table.review.editColumns") }}
            </UButton>
            <ReviewExportMenu
                v-model:blackout="blackout"
                :formats="formats"
                :loading="props.exporting"
                @export="emit('export', $event as TableExportFormat)"
            />
        </div>
    </div>
</template>
