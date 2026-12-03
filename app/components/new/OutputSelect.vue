<script lang="ts" setup>
/**
 * What a PDF upload is worked for: reviewed here over the original, or
 * turned into text. Pasted text has no choice to make.
 *
 * A table has no such choice either: it is always reviewed as a table. With
 * only tables staged the choice gives way to what will happen to them; staged
 * beside other files, it is named for those files and the tables are noted
 * apart.
 */
const pdfReview = defineModel<boolean>({ default: false });

const props = defineProps<{
    /** Staged table files, reviewed as tables whatever is chosen here. */
    tables?: number;
    /** Staged files of any other kind, which the choice applies to. */
    others?: number;
}>();

const onlyTables = computed(() => (props.tables ?? 0) > 0 && (props.others ?? 0) === 0);
const mixed = computed(() => (props.tables ?? 0) > 0 && (props.others ?? 0) > 0);

const { t } = useI18n();

const options = [
    {
        value: "pdf" as const,
        label: "new.output.pdfReview",
        hint: "new.output.pdfReviewHint",
        help: "new.output.pdfReviewHelp",
    },
    {
        value: "text" as const,
        label: "new.output.textReview",
        hint: "new.output.textReviewHint",
        help: "new.output.textReviewHelp",
    },
];

const selected = computed({
    get: () => (pdfReview.value ? "pdf" : "text"),
    set: (value: string) => {
        pdfReview.value = value === "pdf";
    },
});

const active = computed(() => options.find((option) => option.value === selected.value));
</script>

<template>
    <div v-if="onlyTables" class="flex flex-col gap-2.5">
        <div class="text-sm font-semibold text-highlighted">
            {{ t("new.output.title") }}
        </div>
        <div
            class="flex items-center gap-2 rounded-(--ui-radius) bg-primary/10 px-3 py-2 text-sm font-semibold text-primary"
        >
            <UIcon name="i-lucide-sheet" class="size-4" />
            {{ t("new.output.tableReview") }}
        </div>
        <p class="text-xs text-muted">{{ t("new.output.tableReviewHint") }}</p>
    </div>

    <div v-else class="flex flex-col gap-2.5">
        <div class="text-sm font-semibold text-highlighted">
            {{ t(mixed ? "new.output.forDocuments" : "new.output.title") }}
        </div>
        <UFieldGroup class="w-full">
            <UButton
                v-for="option in options"
                :key="option.value"
                block
                :variant="selected === option.value ? 'soft' : 'ghost'"
                :color="selected === option.value ? 'primary' : 'neutral'"
                :icon="selected === option.value ? 'i-lucide-check' : undefined"
                :class="selected === option.value ? 'font-semibold' : 'text-muted'"
                :aria-pressed="selected === option.value"
                @click="selected = option.value"
            >
                {{ t(option.label) }}
            </UButton>
        </UFieldGroup>

        <div class="flex items-start justify-between gap-2">
            <p class="text-xs text-muted">
                {{ t(active?.hint ?? "") }}
            </p>

            <UPopover mode="hover" :content="{ side: 'left', align: 'start' }">
                <UButton
                    icon="i-lucide-circle-help"
                    variant="ghost"
                    color="neutral"
                    size="xs"
                    :aria-label="t(active?.help ?? '')"
                />
                <template #content>
                    <p class="max-w-80 p-3 text-xs leading-relaxed text-default">
                        {{ t(active?.help ?? "") }}
                    </p>
                </template>
            </UPopover>
        </div>

        <p
            v-if="mixed"
            class="flex items-start gap-2 border-t border-default pt-2.5 text-xs text-muted"
        >
            <UIcon name="i-lucide-sheet" class="mt-0.5 size-3.5 flex-none" />
            {{ t("new.output.tablesAside", props.tables ?? 0) }}
        </p>
    </div>
</template>