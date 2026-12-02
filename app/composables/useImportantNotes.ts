/** The data protection officer's leaflet on which data count as personal. */
const MERKBLATT_PERSONENDATEN_URL =
    "https://media.bs.ch/original_file/d396334a6d4029edb64f24aa888e4262934df911/merkblatt-personendaten.pdf";

/**
 * The notes a user has to know before relying on AnonyMate: detection misses
 * things, and what has to go depends on the case.
 *
 * They appear twice on purpose, in the disclaimer the user confirms and on
 * the first slide of the tour, so they are written once here as HTML for both.
 *
 * @returns The notes' title and body.
 */
export function useImportantNotes() {
    const { t } = useI18n();

    const title = computed(() => t("notes.title"));

    const html = computed(
        () =>
            `<p class="mb-2">${t("notes.verify")}</p>` +
            `<p>${t("notes.whatToRedact")} ` +
            `<a href="${MERKBLATT_PERSONENDATEN_URL}" target="_blank" rel="noopener noreferrer" class="underline">${t("notes.merkblatt")}</a></p>`,
    );

    return { title, html };
}
