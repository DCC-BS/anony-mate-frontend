/**
 * Writes the reviewed marks of a PDF onto the PDF itself.
 *
 * The file and the marks travel as one submission, as for the redact
 * endpoint: the marked PDF is the only thing that comes back, collected by
 * `resource/[id]` once the task has finished.
 */
export default apiHandler
    .withMethod("POST")
    .withBodyProvider<FormData>(fileWithOptions)
    .build("/anonymize/pdf/annotate/async");
