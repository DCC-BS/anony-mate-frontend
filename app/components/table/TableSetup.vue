<script lang="ts" setup>
/**
 * Where the reader picks the columns of a table to redact, once it is read.
 *
 * One form on the page rather than a wizard over it: the sheet, the columns
 * and how each is redacted depend on one another and are worth seeing at
 * once. Every column shows its header and its first values, since the header
 * alone rarely tells what a column holds.
 */
import { FREE_TEXT } from "~/composables/useTableSetup";
import type { StoredDocument } from "~/types/storedDocument";

const props = defineProps<{ document: StoredDocument }>();

const { t } = useI18n();
const { entityName } = useEntityName();
const { documentGroupName } = useGroupName();

const {
    table,
    picked,
    modeOf,
    toggle,
    toggleSheet,
    setMode,
    start,
    changeDelimiter,
} = useTableSetup(() => props.document);

const { retry } = useDocumentQueue();

/** The file is out being read, for the first time or with another separator. */
const isReading = computed(() =>
    ["staged", "converting"].includes(props.document.status)
);
const hasFailed = computed(() => props.document.status === "failed");

const sheets = computed(() => table.value?.sheets ?? []);
const activeSheet = ref<string>();
watchEffect(() => {
    if (!sheets.value.some((sheet) => sheet.name === activeSheet.value)) {
        activeSheet.value = sheets.value[0]?.name;
    }
});
const sheet = computed(() =>
    sheets.value.find((entry) => entry.name === activeSheet.value)
);

const sheetItems = computed(() =>
    sheets.value.map((entry) => {
        const count = picked.value.filter((choice) => choice.sheet === entry.name).length;
        return {
            label: entry.name,
            value: entry.name,
            badge: count > 0 ? String(count) : undefined
        };
    })
);

/** Header box: ticked when every column of the sheet is, half when some are. */
const allPicked = computed<boolean | "indeterminate">(() => {
    const columns = sheet.value?.columns ?? [];
    const count = columns.filter((column) => modeOf(sheet.value?.name ?? "", column.index)).length;
    if (count === 0) {
        return false;
    }
    return count === columns.length ? true : "indeterminate";
});

const labels = computed(() => Object.keys(props.document.entityTypes));
const modeItems = computed(() => [
    {
        label: t("table.setup.freeText"),
        value: FREE_TEXT,
        icon: "i-lucide-text-search",
        description: t("table.setup.freeTextHint")
    },
    { type: "label" as const, label: t("table.setup.wholeAs") },
    ...labels.value.map((label) => ({ label: entityName(label), value: label }))
]);

/** Separators a CSV can be read with, by the key of their name. */
const DELIMITERS: [value: string, key: string][] = [
    [",", "comma"],
    [";", "semicolon"],
    ["\t", "tab"],
    ["|", "pipe"]
];

const delimiterItems = computed(() =>
    DELIMITERS.map(([value, key]) => ({ label: t(`table.setup.delimiters.${key}`), value }))
);

/** Excel's name for a column: A to Z, then AA. */
function columnLetter(index: number): string {
    let letter = "";
    for (let rest = index + 1; rest > 0; rest = Math.floor((rest - 1) / 26)) {
        letter = String.fromCharCode(65 + ((rest - 1) % 26)) + letter;
    }
    return letter;
}

const freeTextCount = computed(() => picked.value.filter((choice) => choice.entity === null).length);
const wholeCount = computed(() => picked.value.length - freeTextCount.value);

/** Set once the reader tried to start with nothing picked, to say why nothing happened. */
const triedEmpty = ref(false);
watch(picked, (value) => {
    if (value.length > 0) {
        triedEmpty.value = false;
    }
});

async function submit(): Promise<void> {
    if (picked.value.length === 0) {
        triedEmpty.value = true;
        return;
    }
    await start();
}
</script>

<template>
    <div class="flex h-full min-h-0 flex-col gap-3 px-4 py-3">
        <div class="flex min-w-0 items-center gap-2">
            <ReviewDocumentTitle :document-id="props.document.id" :name="props.document.name">
                {{ t("table.setup.subtitle") }}
            </ReviewDocumentTitle>
        </div>

        <div class="grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(0,1fr)_var(--width-detections)]">
            <UCard
                class="flex min-h-0 flex-col overflow-hidden ring ring-default"
                :ui="{ header: 'p-0 sm:p-0', body: 'relative min-h-0 flex-1 overflow-y-auto p-0 sm:p-0' }"
            >
                <template #header>
                    <UTabs
                        v-if="sheets.length > 1"
                        v-model="activeSheet"
                        :items="sheetItems"
                        :content="false"
                        variant="link"
                        class="px-4 pt-2"
                    />
                    <div
                        class="grid h-10 grid-cols-[20px_minmax(0,1fr)] items-center gap-3 px-5 text-meta font-medium uppercase tracking-wider text-dimmed md:grid-cols-[20px_minmax(0,13rem)_minmax(0,1fr)_13rem]"
                    >
                        <UCheckbox
                            :model-value="allPicked"
                            :disabled="isReading"
                            :aria-label="t('table.setup.pickAll')"
                            @update:model-value="(value) => sheet && toggleSheet(sheet.name, value === true)"
                        />
                        <span>{{ t("table.setup.column") }}</span>
                        <span class="hidden md:block">{{ t("table.setup.values") }}</span>
                        <span class="hidden md:block">{{ t("table.setup.mode") }}</span>
                    </div>
                </template>

                <div
                    v-if="isReading"
                    class="absolute inset-0 z-10 flex items-center justify-center gap-2 bg-default/70 text-sm text-muted"
                >
                    <UIcon name="i-lucide-loader-circle" class="size-4 animate-spin" />
                    {{ t("table.setup.reading") }}
                </div>
                <div
                    v-else-if="hasFailed"
                    class="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-default/90 p-6 text-center text-sm text-muted"
                    role="alert"
                >
                    <UIcon name="i-lucide-circle-alert" class="size-6 text-error" />
                    {{ t("table.setup.unreadable") }}
                    <UButton variant="soft" icon="i-lucide-rotate-ccw" @click="retry(props.document.id)">
                        {{ t("documents.table.retry") }}
                    </UButton>
                </div>

                <ul v-if="sheet" :aria-label="t('table.setup.columns')">
                    <li
                        v-for="column in sheet.columns"
                        :key="column.index"
                        class="grid grid-cols-[20px_minmax(0,1fr)] items-center gap-x-3 gap-y-2 border-b border-default px-5 py-2.5 text-sm transition-colors last:border-b-0 md:grid-cols-[20px_minmax(0,13rem)_minmax(0,1fr)_13rem]"
                        :class="modeOf(sheet.name, column.index) ? 'bg-primary/5' : 'hover:bg-muted'"
                    >
                        <UCheckbox
                            :id="`column-${column.index}`"
                            :model-value="Boolean(modeOf(sheet.name, column.index))"
                            :disabled="isReading"
                            @update:model-value="(value) => toggle(sheet?.name ?? '', column.index, value === true)"
                        />
                        <label :for="`column-${column.index}`" class="min-w-0 cursor-pointer">
                            <span class="block truncate font-medium text-highlighted" :title="column.header">
                                {{ column.header || t("table.setup.untitled") }}
                            </span>
                            <span class="block text-xs text-dimmed">
                                {{ t("table.setup.letter", { letter: columnLetter(column.index) }) }}
                            </span>
                        </label>
                        <p
                            class="col-start-2 min-w-0 truncate text-muted md:col-start-auto"
                            :title="column.samples.join(' · ')"
                        >
                            <template v-if="column.samples.length">
                                <template v-for="(sample, index) in column.samples" :key="index">
                                    <span v-if="index > 0" class="px-1 text-dimmed">·</span>
                                    <span>{{ sample }}</span>
                                </template>
                            </template>
                            <span v-else class="italic text-dimmed">{{ t("table.setup.empty") }}</span>
                        </p>
                        <div class="col-start-2 md:col-start-auto">
                            <USelect
                                v-if="modeOf(sheet.name, column.index)"
                                :model-value="modeOf(sheet.name, column.index)"
                                :items="modeItems"
                                :aria-label="t('table.setup.modeOf', { column: column.header || columnLetter(column.index) })"
                                class="w-full"
                                :ui="{ content: 'min-w-72' }"
                                @update:model-value="(value) => setMode(sheet?.name ?? '', column.index, String(value))"
                            >
                                <template #leading="{ modelValue }">
                                    <UIcon
                                        v-if="modelValue === FREE_TEXT"
                                        name="i-lucide-text-search"
                                        class="size-4 text-dimmed"
                                    />
                                    <EntityDot v-else :label="String(modelValue)" />
                                </template>
                                <template #item-leading="{ item }">
                                    <EntityDot
                                        v-if="typeof item === 'object' && 'value' in item && item.value !== FREE_TEXT"
                                        :label="String(item.value)"
                                    />
                                </template>
                            </USelect>
                        </div>
                    </li>
                </ul>
            </UCard>

            <div class="flex flex-col gap-4">
                <UCard class="ring ring-default" :ui="{ body: 'flex flex-col gap-4 p-4 sm:p-5' }">
                    <div class="flex flex-col gap-1">
                        <span class="text-xs font-semibold uppercase tracking-wide text-muted">
                            {{ t("table.setup.file") }}
                        </span>
                        <p class="text-sm text-default">
                            {{ t("table.setup.sheetCount", { count: sheets.length }) }}
                            · {{ t("table.setup.rowCount", { count: sheet?.rows ?? 0 }) }}
                        </p>
                    </div>

                    <UFormField
                        v-if="table?.delimiter"
                        :label="t('table.setup.delimiter')"
                        :help="t('table.setup.delimiterHint')"
                    >
                        <USelect
                            :model-value="table.delimiter"
                            :items="delimiterItems"
                            :disabled="isReading"
                            class="w-full"
                            @update:model-value="(value) => changeDelimiter(String(value))"
                        />
                    </UFormField>

                    <div class="flex flex-col gap-2 text-sm">
                        <span class="text-xs font-semibold uppercase tracking-wide text-muted">
                            {{ t("table.setup.modes") }}
                        </span>
                        <p class="flex gap-2 text-muted">
                            <UIcon name="i-lucide-text-search" class="mt-0.5 size-4 flex-none text-dimmed" />
                            <span>
                                <span class="font-medium text-default">{{ t("table.setup.freeText") }}</span>
                                — {{ t("table.setup.freeTextExplained", { group: documentGroupName(props.document.entityGroupName) }) }}
                            </span>
                        </p>
                        <p class="flex gap-2 text-muted">
                            <UIcon name="i-lucide-columns-3" class="mt-0.5 size-4 flex-none text-dimmed" />
                            <span>
                                <span class="font-medium text-default">{{ t("table.setup.wholeColumn") }}</span>
                                — {{ t("table.setup.wholeExplained") }}
                            </span>
                        </p>
                    </div>
                </UCard>

                <div class="flex flex-col gap-2">
                    <p
                        v-if="triedEmpty"
                        class="flex items-start gap-1.5 text-xs text-error"
                        role="alert"
                    >
                        <UIcon name="i-lucide-circle-alert" class="mt-0.5 size-3.5 shrink-0" />
                        {{ t("table.setup.nothingPicked") }}
                    </p>
                    <p v-else-if="picked.length" class="text-xs text-muted tabular-nums">
                        {{ t("table.setup.summary", { free: freeTextCount, whole: wholeCount }) }}
                    </p>
                    <UButton
                        block
                        size="lg"
                        icon="i-lucide-wand-sparkles"
                        :disabled="isReading || hasFailed"
                        @click="submit"
                    >
                        {{ t("table.setup.start", picked.length) }}
                    </UButton>
                </div>
            </div>
        </div>
    </div>
</template>
