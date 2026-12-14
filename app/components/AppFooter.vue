<script lang="ts" setup>
const config = useRuntimeConfig();
const { data } = useAppAuth();
/** The signed-in user's address, so feedback can be answered without typing it. */
const userMail = computed(() => data.value?.user?.email ?? undefined);
</script>

<template>
    <div class="border-t border-default py-1">
        <DataBsFooter>
            <!-- As in Transcribo and TextMate: the feedback button sits in
                 the footer, where it covers no part of a review. The layer
                 is only loaded when USE_FEEDBACK is on. -->
            <template #right>
                <div v-if="config.public.useFeedback" class="flex justify-end">
                    <FeedbackControl :default-mail="userMail" inline />
                </div>
            </template>
        </DataBsFooter>
    </div>
</template>
