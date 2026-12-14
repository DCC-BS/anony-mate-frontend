import type { H3Event } from "h3";

/**
 * Reads an upload and its JSON-encoded `options` part, to send on as they came.
 *
 * Every file route of the API takes this pair: the file, and the settings as
 * one JSON string beside it, sent as a file part since the API caps plain
 * form fields at 1 MB. Options that come as a file, gzipped, go on as they are.
 */
export async function fileWithOptions(event: H3Event): Promise<FormData> {
    const inputFormData = await readFormData(event);
    const file = inputFormData.get("file");
    const options = inputFormData.get("options");

    if (!file || !(file instanceof File)) {
        throw createError({
            statusCode: 400,
            statusMessage: "File is required and must be a valid file",
        });
    }
    if (!options) {
        throw createError({
            statusCode: 400,
            statusMessage: "Options are required and must be JSON encoded",
        });
    }

    const formData = new FormData();
    formData.append("file", file, file.name);
    if (options instanceof File) {
        formData.append("options", options, options.name);
    } else {
        formData.append(
            "options",
            new Blob([options], { type: "application/json" }),
            "options.json",
        );
    }
    return formData;
}
