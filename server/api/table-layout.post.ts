/**
 * Reads a table file's sheets and columns, for the reader to pick the columns
 * to redact. The layout is collected by `resource/[id]` once the task has
 * finished.
 */
export default apiHandler
    .withMethod("POST")
    .withBodyProvider<FormData>(fileWithOptions)
    .build("/anonymize/table/layout/async");
