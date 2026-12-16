import { Config } from './config';
import { parse } from './parser';
import { walkTasks } from './task-item';
import { getIndentLevel, parseHeading } from '../shared/text-utils';

/**
 * 完了済みの先頭階層タスク(配下もすべて完了)を、アーカイブ見出しの末尾へ移す。
 * アーカイブ見出しがなければ、設定の先頭の名前でファイル末尾に作る。
 */
export function archiveCompleted(content: string, tabSize: number, config: Config): { text: string; moved: number } {
    const eol = content.includes('\r\n') ? '\r\n' : '\n';
    const lines = content.split(/\r?\n/);

    const removed = new Set<number>();
    const blocks: string[][] = [];
    for (const task of parse(content, tabSize, config)) {
        let allDone = task.isCompleted;
        walkTasks(task.children, t => { if (!t.isCompleted) { allDone = false; } });
        if (!allDone) { continue; }

        // 配下のタスクとメモは、より深くインデントされた連続行
        const level = getIndentLevel(lines[task.lineIndex], tabSize);
        let end = task.lineIndex;
        while (end + 1 < lines.length && lines[end + 1].trim() !== '' && getIndentLevel(lines[end + 1], tabSize) > level) { end++; }
        blocks.push(lines.slice(task.lineIndex, end + 1));
        for (let i = task.lineIndex; i <= end; i++) { removed.add(i); }
    }
    if (blocks.length === 0) { return { text: content, moved: 0 }; }
    const moved = blocks.length;
    const block = blocks.flat();

    const names = config.archiveHeadings.map(h => h.toLowerCase());
    let archiveAt = -1;
    let archiveLevel = 0;
    let inCode = false;
    for (let i = 0; i < lines.length; i++) {
        if (/^\s*```/.test(lines[i])) { inCode = !inCode; continue; }
        const h = inCode ? undefined : parseHeading(lines[i]);
        if (h && names.includes(h.text.toLowerCase())) { archiveAt = i; archiveLevel = h.level; break; }
    }

    if (archiveAt < 0) {
        const kept = lines.filter((_, i) => !removed.has(i));
        while (kept.length > 0 && kept[kept.length - 1].trim() === '') { kept.pop(); }
        kept.push('', `## ${config.archiveHeadings[0]}`, '', ...block, '');
        return { text: kept.join(eol), moved };
    }

    // 見出しの節の終わり(次の同階層以上の見出し)の手前、末尾の空行を除いた位置へ挿入する
    let sectionEnd = lines.length;
    inCode = false;
    for (let i = archiveAt + 1; i < lines.length; i++) {
        if (/^\s*```/.test(lines[i])) { inCode = !inCode; continue; }
        const h = inCode ? undefined : parseHeading(lines[i]);
        if (h && h.level <= archiveLevel) { sectionEnd = i; break; }
    }
    let insertAt = sectionEnd;
    while (insertAt - 1 > archiveAt && lines[insertAt - 1].trim() === '') { insertAt--; }

    const out: string[] = [];
    lines.forEach((line, i) => {
        if (i === insertAt) { out.push(...(insertAt - 1 === archiveAt ? [''] : []), ...block); }
        if (!removed.has(i)) { out.push(line); }
    });
    if (insertAt === lines.length) { out.push(...(insertAt - 1 === archiveAt ? [''] : []), ...block); }
    return { text: out.join(eol), moved };
}
