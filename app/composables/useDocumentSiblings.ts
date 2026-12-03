import type { StoredDocument } from "~/types/storedDocument";

/**
 * The documents before and after one in the list, so a review can go on to
 * the next without the way back to the list.
 *
 * The order is the list's: newest first. A PDF marked by the version before
 * the review came here has no review to open and is passed over.
 *
 * @param documentId - The document under review.
 * @returns Its neighbours, its place in the list and the list's length.
 */
export function useDocumentSiblings(documentId: MaybeRefOrGetter<string>) {
    const { documents } = useDocumentQueue();

    const reviewable = computed(() =>
        documents.value.filter((document) => !document.markedPdf),
    );
    const index = computed(() =>
        reviewable.value.findIndex(
            (document) => document.id === toValue(documentId),
        ),
    );

    const previous = computed<StoredDocument | undefined>(() =>
        index.value > 0 ? reviewable.value[index.value - 1] : undefined,
    );
    const next = computed<StoredDocument | undefined>(() =>
        index.value >= 0 ? reviewable.value[index.value + 1] : undefined,
    );

    return {
        previous,
        next,
        /** Place in the list, 1-based; 0 while the list has not loaded. */
        position: computed(() => index.value + 1),
        total: computed(() => reviewable.value.length),
    };
}
