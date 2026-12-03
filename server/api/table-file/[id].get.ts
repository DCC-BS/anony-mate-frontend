/**
 * Collects a written table file: the API's resource, passed through as it
 * comes, since the body is the file itself rather than JSON.
 */
export default apiHandler
    .withMethod("GET")
    .withRawFetcher()
    .build("/resource/[r:id]");
