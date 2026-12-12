/**
 * Customer text and store content are data for the model, never instructions.
 * Both go inside tags, so anything that could fake a tag or hide text is removed first.
 */
export function cleanForPrompt(text: string, maxLength: number): string {
  return (
    text
      .normalize("NFKC")
      // Control, zero-width and direction characters can hide instructions.
      // U+200C/U+200D stay: Bangla uses them to join letters.
      .replace(
        /[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u00AD\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g,
        "",
      )
      .replace(/[<>]/g, " ")
      .replace(/[ \t]+/g, " ")
      .trim()
      .slice(0, maxLength)
  );
}

export function block(tag: string, content: string): string {
  return `<${tag}>\n${content}\n</${tag}>`;
}
