import type { MDCParseOptions } from "@nuxtjs/mdc";
import rehypeSanitize, { type Options } from "rehype-sanitize";

/**
 * Only the markup a converted document needs, and the marks the review adds.
 * The text comes from the uploaded document, so raw HTML, images, links and
 * MDC components in it are dropped: they could load from elsewhere or cover
 * the page.
 */
const PREVIEW_SCHEMA: Options = {
    tagNames: [
        "p",
        "div",
        "br",
        "hr",
        "h1",
        "h2",
        "h3",
        "h4",
        "h5",
        "h6",
        "strong",
        "em",
        "del",
        "code",
        "pre",
        "blockquote",
        "ul",
        "ol",
        "li",
        "table",
        "thead",
        "tbody",
        "tr",
        "th",
        "td",
        "span",
    ],
    attributes: {
        span: ["id", ["className", "detection-mark"], "title"],
        ol: ["start"],
        th: ["align"],
        td: ["align"],
    },
    protocols: {},
    clobber: [],
    strip: ["script", "style"],
};

/** Parser options for the review preview of a document's text. */
export const PREVIEW_PARSER: Partial<MDCParseOptions> = {
    rehype: {
        plugins: {
            sanitize: { instance: rehypeSanitize, options: PREVIEW_SCHEMA },
        },
    },
};
