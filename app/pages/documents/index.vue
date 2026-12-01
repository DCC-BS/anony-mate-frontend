<script lang="ts" setup>
import { useLocalStorage } from "@vueuse/core";

const { t } = useI18n();
const localePath = useLocalePath();
const {
    documents,
    queuePositions,
    scanProgress,
    pending,
    progress,
    isProcessing,
    retry,
} =
    useDocumentQueue();
const { deleteDocument } = getDocumentService();
const { retentionDays } = useDocumentRetention();
const { downloadPdfs, isDownloading } = useBatchPdfDownload();

const showRetentionHint = useLocalStorage("retention-hint-visible", true);

/** Ids ticked for a batch download. */
const selected = ref<string[]>([]);
// A ticked document can be deleted, by hand or by the retention sweep.
watch(documents, (current) => {
    const ids = new Set(current.map((document) => document.id));
    selected.value = selected.value.filter((id) => ids.has(id));
});

const query = ref("");

const visibleDocuments = computed(() => {
    const needle = query.value.trim().toLowerCase();
    return needle
        ? documents.value.filter((document) =>
              document.name.toLowerCase().includes(needle)
          )
        : documents.value;
});

const hasDocuments = computed(() => documents.value.length > 0);
</script>

<template>
    <div class="flex h-full min-h-0 flex-col gap-3 px-4 py-3">
        <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
                <h1 class="text-xl font-bold text-highlighted">
                    {{ t("documents.title") }}
                </h1>
            </div>

            <UButton id="new-document-button" icon="i-lucide-plus" :to="localePath('/new')">
                {{ t("documents.new") }}
            </UButton>
        </div>

        <UCard v-if="isProcessing && pending.length > 1" :ui="{ body: 'flex flex-col gap-2' }">
            <div class="flex items-center justify-between text-sm">
                <span class="text-muted">
                    {{ t("documents.processing", { count: pending.length }) }}
                </span>
                <span class="tabular-nums text-muted">{{ progress }}%</span>
            </div>
            <UProgress :model-value="progress" />
        </UCard>

        <!-- Client only: the dismissed state lives in localStorage, which the server cannot read -->
        <ClientOnly>
            <UAlert
                v-if="showRetentionHint"
                icon="i-lucide-info"
                color="info"
                variant="soft"
                :title="t('documents.retention.title')"
                :description="t('documents.retention.description', { days: retentionDays })"
                close
                @update:open="(open) => (showRetentionHint = open)"
            />
        </ClientOnly>

        <div v-if="hasDocuments" class="flex flex-wrap items-center gap-2">
            <UInput
                v-model="query"
                class="min-w-48 flex-1"
                icon="i-lucide-search"
                size="sm"
                :placeholder="t('documents.search')"
            />
            <!-- One group, so the actions wrap together on a narrow screen. -->
            <div v-if="selected.length > 0" class="flex items-center gap-2">
                <span class="text-xs text-muted tabular-nums">
                    {{ t("documents.batch.selected", { count: selected.length }) }}
                </span>
                <UButton
                    icon="i-lucide-download"
                    size="sm"
                    :loading="isDownloading"
                    @click="downloadPdfs(selected)"
                >
                    {{ t("documents.batch.download", selected.length) }}
                </UButton>
                <UButton
                    variant="ghost"
                    color="neutral"
                    size="sm"
                    :disabled="isDownloading"
                    @click="selected = []"
                >
                    {{ t("documents.batch.clear") }}
                </UButton>
            </div>
        </div>

        <div v-if="hasDocuments" class="flex min-h-0 flex-1 flex-col">
            <DocumentsDocumentTable
                id="document-list"
                v-model:selected="selected"
                :documents="visibleDocuments"
                :queue-positions="queuePositions"
                :scan-progress="scanProgress"
                @retry="retry"
                @remove="deleteDocument"
            />

            <p
                v-if="!visibleDocuments.length"
                class="p-6 text-center text-xs text-dimmed"
            >
                {{ t("documents.noMatches") }}
            </p>
        </div>

        <UCard v-else id="document-list" :ui="{ body: 'p-10 text-center flex flex-col items-center gap-3' }">
            <UIcon name="i-lucide-inbox" class="size-8 text-dimmed" />
            <p class="text-sm text-muted">{{ t("documents.empty") }}</p>
            <UButton variant="soft" :to="localePath('/new')">
                {{ t("documents.new") }}
            </UButton>
        </UCard>
    </div>
</template>
