<script lang="ts" setup>
/**
 * The start of a review's header: back to the list, a step to the document
 * before or after this one, and the document's name with a line of facts.
 *
 * The steps come before the name so they stay under the pointer whatever the
 * next document is called, and point up and down as the list they walk does.
 * The facts are given in the default slot; the place in the list leads them.
 */
const props = defineProps<{ documentId: string; name: string }>();

const { t } = useI18n();
const localePath = useLocalePath();
const { previous, next, position, total } = useDocumentSiblings(
    () => props.documentId
);
</script>

<template>
    <div class="flex min-w-0 items-center gap-1">
        <UButton
            variant="ghost"
            color="neutral"
            icon="i-lucide-arrow-left"
            :to="localePath('/documents')"
            :aria-label="t('review.back')"
        />
        <template v-if="total > 1">
            <USeparator orientation="vertical" class="mx-1 h-5" />
            <UTooltip :text="previous ? t('review.steps.previous', { name: previous.name }) : undefined">
                <UButton
                    variant="ghost"
                    color="neutral"
                    icon="i-lucide-chevron-up"
                    :to="previous ? localePath(`/documents/${previous.id}`) : undefined"
                    :disabled="!previous"
                    :aria-label="t('review.steps.previousLabel')"
                />
            </UTooltip>
            <UTooltip :text="next ? t('review.steps.next', { name: next.name }) : undefined">
                <UButton
                    variant="ghost"
                    color="neutral"
                    icon="i-lucide-chevron-down"
                    :to="next ? localePath(`/documents/${next.id}`) : undefined"
                    :disabled="!next"
                    :aria-label="t('review.steps.nextLabel')"
                />
            </UTooltip>
        </template>

        <div class="ms-2 min-w-0">
            <h1 class="truncate text-title font-semibold text-highlighted" :title="props.name">
                {{ props.name }}
            </h1>
            <p class="truncate text-xs text-muted">
                <span v-if="total > 1" class="tabular-nums">
                    {{ t("review.steps.position", { position, total }) }} ·
                </span>
                <slot />
            </p>
        </div>
    </div>
</template>
