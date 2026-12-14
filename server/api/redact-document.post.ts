/**
 * Converts and redacts one uploaded document in a single submission.
 *
 * The file is the only thing that travels: the API keeps the converted text
 * and scans it there, rather than handing it back for the browser to send in
 * again.
 */
export default apiHandler
    .withMethod("POST")
    .withBodyProvider<FormData>(fileWithOptions)
    .build("/anonymize/file/async");
