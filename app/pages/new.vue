<script lang="ts" setup>
const { t } = useI18n();
const localePath = useLocalePath();
const router = useRouter();

const { groups, blacklist, payloadFor } = useEntityGroups();
const { addDocument } = getDocumentService();
const { pump } = useDocumentQueue();

const selectedGroup = ref<string>();
/** Review PDFs here over the original, rather than only converting them to text. */
const markedPdf = ref(false);
/** True from the click until the queue has the documents and the route moves. */
const isStarting = ref(false);

// Pick the full preset: missing a category costs more than reviewing a few
// findings too many. On a first run the presets are seeded one by one, so a
// group picked before the full preset arrives is swapped for it, unless the
// user has chosen a group since.
let autoPicked: string | undefined;
watch(
    groups,
    (available) => {
        const full = available.find(
            (group) => group.builtin && group.name === "full"
        );
        if (!selectedGroup.value || selectedGroup.value === autoPicked) {
            autoPicked = (full ?? available[0])?.id;
            selectedGroup.value = autoPicked;
        }
    },
    { immediate: true }
);

const tab = ref<"files" | "paste">("files");
const stagedFiles = ref<File[]>([]);
const uploadLabels = computed(() => ({
    label: t("new.dropTitle"),
    description: t("new.dropHint")
}));
const pastedText = ref("");
/** Staged table files: reviewed as tables, whatever output is chosen. */
const stagedTables = computed(() => stagedFiles.value.filter(isTable).length);

const tabItems = computed(() => [
    { label: t("new.tabs.files"), value: "files" as const },
    { label: t("new.tabs.paste"), value: "paste" as const }
]);

const canStart = computed(
    () =>
        Boolean(selectedGroup.value) &&
        (tab.value === "files"
            ? stagedFiles.value.length > 0
            : pastedText.value.trim().length > 0)
);

/**
 * A staged non-PDF cannot be reviewed over the original — the marked-PDF
 * flow needs a PDF to mark. True while such a file sits in PDF mode. A table
 * has a review of its own, whichever mode is set.
 */
const pdfBlocked = computed(
    () =>
        markedPdf.value &&
        tab.value === "files" &&
        stagedFiles.value.some((file) => !isPdf(file) && !isTable(file))
);

/**
 * Queues the staged files or the pasted text and returns to the overview,
 * where the queue reports progress.
 */
async function start() {
    // Queueing takes long enough on a handful of files for a second click to
    // land, and each one would queue the same documents again.
    if (isStarting.value) {
        return;
    }
    isStarting.value = true;

    try {
        const group = groups.value.find(
            (entry) => entry.id === selectedGroup.value
        );
        const shared = {
            status: "staged" as const,
            entityTypes: payloadFor(selectedGroup.value as string),
            entityGroupId: group?.id ?? "",
            entityGroupName: group?.name ?? "",
            threshold: DETECTION_THRESHOLD,
            blacklist: blacklist.value
        };

        if (tab.value === "files") {
            for (const file of stagedFiles.value) {
                await addDocument({
                    ...shared,
                    name: file.name,
                    text: "",
                    file,
                    // A PDF is reviewed here over the original, a table
                    // cell by cell once its columns are picked; any other
                    // file is converted and reviewed as text.
                    pdfReview: markedPdf.value && isPdf(file),
                    tableReview: isTable(file)
                });
            }
            stagedFiles.value = [];
        } else {
            await addDocument({
                ...shared,
                name: t("new.pastedName", { date: new Date().toLocaleString() }),
                text: pastedText.value
            });
            pastedText.value = "";
        }

        void pump();
        await router.push(localePath("/documents"));
    } finally {
        isStarting.value = false;
    }
}
</script>

<template>
    <div class="flex h-full flex-col gap-4 overflow-y-auto px-4 py-3">
        <div>
            <h1 class="text-xl font-bold text-highlighted">
                {{ t("new.title") }}
            </h1>
        </div>

        <div class="grid gap-4 lg:grid-cols-3">
            <UCard id="upload-card" class="lg:col-span-2" :ui="{ body: 'flex flex-col gap-4' }">
                <UTabs v-model="tab" :items="tabItems" :content="false" />

                <template v-if="tab === 'files'">
                    <UFileUpload
                        v-model="stagedFiles"
                        multiple
                        layout="list"
                        position="outside"
                        size="sm"
                        :accept="UPLOAD_ACCEPT"
                        icon="i-lucide-file-up"
                        :label="uploadLabels.label"
                        :description="uploadLabels.description"
                        :ui="{
                            base: 'min-h-40 border-2 border-dashed border-default hover:border-primary transition-colors',
                            files: 'max-h-56 overflow-y-auto'
                        }"
                    />
                    <p class="text-xs text-muted">
                        <template v-if="stagedFiles.length">
                            {{ t("new.staged", { count: stagedFiles.length }) }} ·
                        </template>
                        {{ t("new.privacy") }}
                    </p>
                </template>

                <template v-else>
                    <UTextarea
                        v-model="pastedText"
                        :rows="10"
                        autoresize
                        :placeholder="t('new.pastePlaceholder')"
                        class="w-full"
                    />
                    <div class="text-xs text-muted">
                        {{ t("new.pasteHint", { chars: pastedText.length }) }}
                    </div>
                </template>
            </UCard>

            <div class="flex flex-col gap-4">
                <UCard id="group-select" :ui="{ body: 'sm:p-5 p-4 flex flex-col gap-4' }">
                    <NewGroupSelect v-model="selectedGroup" :groups="groups" />
                </UCard>

                <UCard v-if="tab === 'files'" id="output-select" :ui="{ body: 'sm:p-5 p-4' }">
                    <NewOutputSelect
                        v-model="markedPdf"
                        :tables="stagedTables"
                        :others="stagedFiles.length - stagedTables"
                    />
                </UCard>

                <p
                    v-if="pdfBlocked"
                    class="flex items-start gap-1.5 text-xs text-error"
                    role="alert"
                >
                    <span class="i-lucide-circle-alert size-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                    {{ t("new.pdfOnlyHint") }}
                </p>

                <UButton
                    id="start-button"
                    block
                    size="lg"
                    icon="i-lucide-wand-sparkles"
                    :loading="isStarting"
                    :disabled="!canStart || isStarting || pdfBlocked"
                    @click="start"
                >
                    {{ t("new.start") }}
                </UButton>
            </div>
        </div>
    </div>
</template>
