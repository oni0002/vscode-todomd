import { parseHeading } from '../shared/text-utils';

/** 見出しの節の末尾(次の見出しの手前、末尾の空行を除く)にタスク行を足す。見出しがなければ undefined。 */
export function addTaskUnderHeading(content: string, heading: string, title: string): string | undefined {
    const eol = content.includes('\r\n') ? '\r\n' : '\n';
    const lines = content.split(/\r?\n/);

    let start = -1;
    let end = lines.length;
    let inCode = false;
    for (let i = 0; i < lines.length; i++) {
        if (/^\s*```/.test(lines[i])) { inCode = !inCode; continue; }
        const h = inCode ? undefined : parseHeading(lines[i]);
        if (!h) { continue; }
        if (start < 0) {
            if (h.text === heading) { start = i; }
        } else {
            end = i;
            break;
        }
    }
    if (start < 0) { return undefined; }

    let at = end;
    while (at - 1 > start && lines[at - 1].trim() === '') { at--; }
    lines.splice(at, 0, `- [ ] ${title}`);
    return lines.join(eol);
}
