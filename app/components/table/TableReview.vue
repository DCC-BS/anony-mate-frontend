<script lang="ts" setup>
/**
 * A table document, whichever step it is at: its columns to pick, the picked
 * columns being scanned, or the review of what was found in them.
 */
import type { DocumentView, ReviewTool } from "~/composables/useDocumentReview";
import type { TableCellPosition } from "~/utils/redactTable";

const props = defineProps<{ documentId: string }>();

const { t } = useI18n();

const {
    storedDocument,
    detections,
    counts,
    groups,
    replacements,
    threshold,
    thresholdFloor,
    setState,
    setGroupState,
    setAllOccurrences,
    setAllStates,
    setThreshold,
    occurrenceCount,
    relabel,
    renameDetection,
    removeDetection,
    addDetection,
} = useDocumentReview(() => props.documentId);

const { updateDocument } = getDocumentService();
const { scanProgress, queuePositions } = useDocumentQueue();

const view = ref<DocumentView>("editor");
const blackout = ref(false);
const tool = ref<ReviewTool>("select");
const markerLabel = ref("");

const { selectedId, selectDetection } = useReviewNavigation(
    detections,
    () => [],
    () => 1,
);
const sidebar = useTemplateRef<{ reveal: (id: string) => void }>("sidebar");

/** Which step the table is at. */
const stage = computed<"setup" | "scanning" | "review">(() => {
    const table = storedDocument.value?.table;
    if (!table?.picked.length || storedDocument.value?.status === "setup") {
        return "setup";
    }
    return table.columns.length ? "review" : "scanning";
});

const isBusy = computed(() =>
    ["staged", "converting", "redacting"].includes(storedDocument.value?.status ?? ""),
);
const scanFraction = computed(() => scanProgress.value[props.documentId] ?? null);
const scanPercent = computed(() =>
    scanFraction.value === null ? null : Math.round(scanFraction.value * 100),
);
const queuePosition = computed(() => queuePositions.value[props.documentId] ?? null);

const availableLabels = computed(() => Object.keys(storedDocument.value?.entityTypes ?? {}));

watchEffect(() => {
    if (!markerLabel.value && availableLabels.value.length) {
        markerLabel.value = availableLabels.value[0] as string;
    }
});

function annotate(cell: TableCellPosition, start: number, end: number, text: string): Promise<void> | undefined {
    if (markerLabel.value) {
        return addDetection(markerLabel.value, start, end, text, { ...cell, whole: false });
    }
}

const { exportTable, isExporting } = useTableExport(storedDocument, detections, replacements, blackout);

/** Back to the columns: what was found stays until the table is scanned again. */
function editColumns(): Promise<void> {
    return updateDocument(props.documentId, { status: "setup" });
}

function selectFromTable(id: string | undefined): void {
    void selectDetection(id);
    if (id) {
        sidebar.value?.reveal(id);
    }
}
</script>

<template>
    <template v-if="storedDocument">
        <TableSetup v-if="stage === 'setup'" :document="storedDocument" />

        <div v-else class="flex h-full min-h-0 flex-col gap-3 px-4 py-3">
            <TableHeader
                v-model:view="view"
                v-model:blackout="blackout"
                v-model:tool="tool"
                v-model:marker-label="markerLabel"
                :labels="availableLabels"
                :document-id="props.documentId"
                :name="storedDocument.name"
                :counts="counts"
                :busy="isBusy"
                :exporting="isExporting"
                @edit-columns="editColumns"
                @export="exportTable"
            />

            <div class="grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(0,1fr)_var(--width-detections)]">
                <div
                    v-if="stage === 'scanning'"
                    class="flex flex-col items-center justify-center gap-3 rounded-(--ui-radius) border border-default bg-elevated/40 p-10 text-center"
                >
                    <template v-if="storedDocument.status === 'failed'">
                        <UIcon name="i-lucide-circle-alert" class="size-6 text-error" />
                        <p class="text-sm text-muted">{{ t("documents.status.failedHint") }}</p>
                        <UButton variant="soft" icon="i-lucide-columns-3" @click="editColumns">
                            {{ t("table.review.editColumns") }}
                        </UButton>
                    </template>
                    <template v-else>
                        <UIcon name="i-lucide-scan-text" class="size-6 animate-pulse text-primary" />
                        <p class="text-sm font-medium text-highlighted">{{ t("table.review.scanning") }}</p>
                        <p class="text-xs text-muted tabular-nums">
                            <template v-if="queuePosition">
                                {{ t("documents.status.queued", { position: queuePosition }) }}
                            </template>
                            <template v-else-if="scanPercent !== null">
                                {{ t("documents.status.redactingProgress", { percent: scanPercent }) }}
                            </template>
                        </p>
                        <UProgress :model-value="scanPercent" class="w-64" size="sm" />
                    </template>
                </div>

                <TableView
                    v-else
                    :document="storedDocument"
                    :detections="detections"
                    :view="view"
                    :blackout="blackout"
                    :replacements="replacements"
                    :selected-id="selectedId"
                    :labels="availableLabels"
                    :tool="tool"
                    :marker-label="markerLabel"
                    @select="selectFromTable"
                    @annotate="annotate"
                    @set-state="setState"
                    @set-all-occurrences="setAllOccurrences"
                    @relabel="relabel"
                    @remove-detection="removeDetection"
                />

                <ReviewDetectionSidebar
                    ref="sidebar"
                    :threshold="threshold"
                    :threshold-floor="thresholdFloor"
                    :document-id="props.documentId"
                    :group-id="storedDocument.entityGroupId"
                    :busy="isBusy"
                    :scan-progress="isBusy ? scanFraction : null"
                    :groups="groups"
                    :counts="counts"
                    :selected-id="selectedId"
                    :occurrences-of="occurrenceCount"
                    :readonly="view !== 'editor'"
                    :allow-recompute="true"
                    @update:threshold="setThreshold"
                    @select="selectDetection($event, true)"
                    @set-state="setState"
                    @set-group-state="setGroupState"
                    @set-all-occurrences="setAllOccurrences"
                    @set-all-states="setAllStates"
                    @rename="renameDetection"
                />
            </div>
        </div>
    </template>
</template>
