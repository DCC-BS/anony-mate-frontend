/**
 * Scans an uploaded PDF for redaction without converting it to text.
 *
 * The file is the only thing that travels: by default the marks found come
 * back, to draw over the file the browser kept; with `marked_pdf` set the
 * PDF itself comes back marked. The result is collected by `resource/[id]`
 * once the task has finished.
 */
export default apiHandler
    .withMethod("POST")
    .withBodyProvider<FormData>(fileWithOptions)
    .build("/anonymize/pdf/async");
