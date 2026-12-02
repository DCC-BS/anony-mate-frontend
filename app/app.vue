<script lang="ts" setup>
// The tour visits several pages itself, so it is built here instead of on one.
const onboardingBuilder = useAnonymateTour();

const { t } = useI18n();
const notes = useImportantNotes();
// The shared disclaimer, with AnonyMate's own notes added as a last section.
// Raise the version when the text changes, so everyone confirms it again.
const disclaimer = computed(() => ({
    appName: "AnonyMate",
    version: "1.0.0",
    postfixHtml: `<h3>4. ${notes.title.value}</h3>${notes.html.value}`,
    confirmationText: t("notes.confirmation"),
}));
</script>

<template>
    <UApp>
        <FirstRunOrchestrator
            :onboarding-builder="onboardingBuilder"
            :disclaimer="disclaimer"
        />
        <NuxtLayout>
            <NuxtPage />
        </NuxtLayout>
    </UApp>
</template>
