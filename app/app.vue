<script lang="ts" setup>
import type { DisclaimerConfig } from "@dcc-bs/common-ui.bs.js/types";
import disclaimerHtml from "~/assets/disclaimer.html?raw";

// AnonyMate's own text replaces the common-ui default; the confirmation is
// common-ui's. Bumping the version re-arms the gate for every user.
const disclaimer: DisclaimerConfig = {
    appName: "AnonyMate",
    contentHtml: disclaimerHtml,
    version: "1.0.0",
};

// The tour visits several pages itself, so it is built here instead of on one.
const onboardingBuilder = useAnonymateTour();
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
