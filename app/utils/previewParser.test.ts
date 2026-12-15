import { parseMarkdown } from "@nuxtjs/mdc/runtime";
import { describe, expect, it } from "vitest";
import { PREVIEW_PARSER } from "./previewParser";

async function rendered(markdown: string): Promise<string> {
    const { body } = await parseMarkdown(markdown, PREVIEW_PARSER);
    return JSON.stringify(body);
}

describe("PREVIEW_PARSER", () => {
    it("drops what a document could load or overlay with", async () => {
        const html = await rendered(
            [
                '<img src="https://evil.example/a.png">',
                "![x](https://evil.example/b.png)",
                ':img{src="https://evil.example/c.png"}',
                '<form action="https://evil.example"><input name="pw"></form>',
                '<div style="position:fixed">Session abgelaufen</div>',
                "[Link](https://evil.example)",
            ].join("\n\n"),
        );

        expect(html).not.toContain("evil.example");
        expect(html).not.toMatch(/"(img|form|input|a)"/);
        expect(html).not.toContain("position:fixed");
        expect(html).toContain("Session abgelaufen");
    });

    it("keeps the document's structure and the review's marks", async () => {
        const html = await rendered(
            '# Titel\n\n| A | B |\n|---|---|\n| <span id="detection-1" class="detection-mark" title="Hans">Person-1</span> | x |',
        );

        expect(html).toContain('"h1"');
        expect(html).toContain('"table"');
        expect(html).toContain('"id":"detection-1"');
        expect(html).toContain("detection-mark");
        expect(html).toContain('"title":"Hans"');
    });
});
