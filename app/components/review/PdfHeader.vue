<script lang="ts" setup>
/**
 * The review of a PDF whose marks are decided here: one export, the
 * annotated PDF; no editor or preview tabs, because the file is the only
 * view there is.
 */
import type { ReviewTool } from "~/composables/useDocumentReview";

const props = defineProps<{
    /** The document under review, to step from to its neighbours. */
    documentId: string;
    name: string;
    /** Entity types this document was detected with. */
    labels: string[];
    counts: { total: number; redacted: number; unredacted: number };
    /** While the document is out at the API or the annotated PDF is writing. */
    busy?: boolean;
}>();
const emit = defineEmits<{ exportPdf: [] }>();

/** The tool in the reader's hand, and the type a mark is filed under. */
const tool = defineModel<ReviewTool>("tool", { default: "select" });
const markerLabel = defineModel<string>("markerLabel", { default: "" });

const { t } = useI18n();
const { canUndo, canRedo, undo, redo } = useCommandHistory();
const isExporting = computed(() => props.busy ?? false);
</script>

<template>
    <!-- As ReviewHeader, less the view tabs in its middle track: the
         title on the left, the controls on the right where the text review
         has them. The tools stand with the export they feed. -->
    <div class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <div class="flex min-w-0 items-center gap-2">
            <ReviewDocumentTitle :document-id="props.documentId" :name="props.name">
                {{ t("review.found", { count: props.counts.total }) }}
                · {{ t("review.redactedCount", { count: props.counts.redacted }) }}
            </ReviewDocumentTitle>
        </div>

        <div class="flex items-center justify-end gap-2">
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

            <UButton
                icon="i-lucide-download"
                :loading="isExporting"
                :disabled="props.counts.redacted === 0"
                @click="emit('exportPdf')"
            >
                {{ t("export.annotatedPdf") }}
            </UButton>
        </div>
    </div>
</template>
