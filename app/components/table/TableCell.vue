<script lang="ts" setup>
/**
 * One cell of a table under review: its text with the detections in it,
 * marked as in the text review's editor, or written as the export will write
 * it in the preview.
 */
import type { DocumentView, ReviewTool } from "~/composables/useDocumentReview";
import type { StoredDetection } from "~/types/storedDocument";

const props = defineProps<{
    text: string;
    detections: StoredDetection[];
    view: DocumentView;
    blackout?: boolean;
    replacements: Record<string, string>;
    tool?: ReviewTool;
    nib?: string;
    eraser?: string;
}>();

const emit = defineEmits<{
    select: [detection: StoredDetection];
    menu: [event: MouseEvent, detection: StoredDetection];
}>();

const { buildRedactedText } = useDocumentExport();

/** The cell as a page of its own, which the editor's marks are drawn on. */
const page = computed(() => ({
    page: 1,
    start: 0,
    end: props.text.length,
    text: props.text,
    detections: props.detections,
}));

/** The preview's runs: a redacted detection reads as what replaces it. */
const written = computed(() =>
    segmentsOf(page.value).map((segment) =>
        segment.kind === "text"
            ? segment
            : {
                  ...segment,
                  written: buildRedactedText(
                      segment.text,
                      [{ ...segment.detection, start: 0, end: segment.text.length }],
                      props.blackout ? "blacked" : "placeholder",
                      props.replacements,
                  ),
              },
    ),
);
</script>

<template>
    <ReviewEditablePage
        v-if="props.view === 'editor' && props.detections.length"
        :page="page"
        :replacements="props.replacements"
        :tool="props.tool"
        :nib="props.nib"
        :eraser="props.eraser"
        @select="emit('select', $event)"
        @menu="(event, detection) => emit('menu', event, detection)"
    />
    <div v-else-if="props.view === 'preview' && props.detections.length" class="whitespace-pre-wrap wrap-break-word">
        <template v-for="(part, index) in written" :key="index">
            <span v-if="part.kind === 'text'">{{ part.text }}</span>
            <span
                v-else
                :id="`detection-${part.detection.id}`"
                class="detection-mark"
                :class="part.detection.state === 'redacted' ? 'rounded bg-elevated px-0.5 font-medium text-highlighted' : ''"
                :title="part.text"
            >{{ part.written }}</span>
        </template>
    </div>
    <div v-else-if="props.view === 'editor'" class="whitespace-pre-wrap wrap-break-word"><span data-offset="0">{{ props.text }}</span></div>
    <div v-else class="whitespace-pre-wrap wrap-break-word">{{ props.text }}</div>
</template>
