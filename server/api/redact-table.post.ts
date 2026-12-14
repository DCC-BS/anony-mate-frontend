/**
 * Detects what is to be redacted in the picked columns of a table file. The
 * columns' values and their detections are collected by `resource/[id]` once
 * the task has finished.
 */
export default apiHandler
    .withMethod("POST")
    .withBodyProvider<FormData>(fileWithOptions)
    .build("/anonymize/table/async");
