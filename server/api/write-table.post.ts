/**
 * Writes a table review's cells into the table file. The file is collected by
 * `table-file/[id]` once the task has finished.
 */
export default apiHandler
    .withMethod("POST")
    .withBodyProvider<FormData>(fileWithOptions)
    .build("/anonymize/table/write/async");
