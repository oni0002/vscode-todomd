// 値はファイル由来なので、DOMはtextContent/append(文字列)だけで組み立てる
const vscode = acquireVsCodeApi();

const ICON = {
    calendar: '<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor"><path fill-rule="evenodd" d="M3 2h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zm0 3v8h10V5H3zm1-4h1v2H4V1zm7 0h1v2h-1V1z"/></svg>',
    check: '<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor"><path d="M14.431 3.323l-8.47 10-.79-.036-3.35-4.77.818-.574 2.978 4.24 8.051-9.506.763.646z"/></svg>',
    key: '<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor"><path d="M2 3h12v2H2V3zm0 4h12v2H2V7zm0 4h8v2H2v-2z"/></svg>',
    add: '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor"><path d="M7.5 2h1v5.5H14v1H8.5V14h-1V8.5H2v-1h5.5V2z"/></svg>',
    chevron: '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor"><path d="M10.072 8.024L5.715 3.667l.618-.62L11 7.716v.618L6.333 13l-.618-.619 4.357-4.357z"/></svg>',
};
const KINDS = [
    { key: 'projects', symbol: '+', label: 'Project' },
    { key: 'contexts', symbol: '@', label: 'Context' },
    { key: 'tags', symbol: '#', label: 'Tag' },
];

let model = { nodes: [], filter: { query: '', projects: [], contexts: [], tags: [], overdue: false }, options: { projects: [], contexts: [], tags: [] }, message: '' };
// 既定は折りたたみ。絞り込み中だけ一致を見つけやすいよう展開し、flipは絞り込み中に手動で反転した行
const expanded = new Set((vscode.getState() || {}).expanded || []);
const flipped = new Set();
// 見出しグループは既定で展開。閉じたものだけ覚える
const collapsedGroups = new Set((vscode.getState() || {}).collapsedGroups || []);
let filterKey = '';
const filtering = () => hasFilter(model.filter) || model.filter.query.trim() !== '';
const isOpen = n => n.group ? !collapsedGroups.has(n.key) : filtering() ? !flipped.has(n.key) : expanded.has(n.key);
let focusKey = null;

const $ = id => document.getElementById(id);
const queryEl = $('query'), clearEl = $('clear'), filterEl = $('filter'), chipsEl = $('chips'), treeEl = $('tree'), messageEl = $('message');

function el(tag, className, text) {
    const e = document.createElement(tag);
    if (className) { e.className = className; }
    if (text !== undefined) { e.textContent = text; }
    return e;
}
function icon(name, className) {
    const s = el('span', className);
    s.innerHTML = ICON[name]; // 固定の文字列のみ
    return s;
}
const hasFilter = f => f.overdue || KINDS.some(k => f[k.key].length > 0);

/* ---------- 検索・フィルタ ---------- */
function sendFilter(patch) {
    model.filter = { ...model.filter, ...patch, query: queryEl.value };
    vscode.postMessage({ type: 'filter', filter: model.filter });
}
let timer;
queryEl.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => sendFilter({}), 150); renderBar(); });
// 検索欄の×は、文字とフィルタ(チップ)をまとめて解除する
clearEl.onclick = () => { queryEl.value = ''; queryEl.focus(); sendFilter({ projects: [], contexts: [], tags: [], overdue: false }); renderBar(); };

function renderBar() {
    clearEl.hidden = queryEl.value === '' && !hasFilter(model.filter);
    filterEl.classList.toggle('active', hasFilter(model.filter));
    const chips = [];
    const chip = (text, onclick) => {
        const b = el('button', '', `${text} ×`);
        b.title = 'Remove';
        b.onclick = onclick;
        chips.push(b);
    };
    for (const k of KINDS) {
        for (const v of model.filter[k.key]) { chip(`${k.symbol}${v}`, () => sendFilter({ [k.key]: model.filter[k.key].filter(x => x !== v) })); }
    }
    if (model.filter.overdue) { chip('Overdue', () => sendFilter({ overdue: false })); }
    chipsEl.replaceChildren(...chips);
}

filterEl.onclick = () => vscode.postMessage({ type: 'openMenu' });

/* ---------- タスク一覧 ---------- */
function visibleRows() {
    const rows = [];
    const walk = (nodes, depth, parent) => nodes.forEach(n => {
        rows.push({ node: n, depth, parent });
        if (n.children.length && isOpen(n)) { walk(n.children, depth + 1, n); }
    });
    walk(model.nodes, 0, null);
    return rows;
}

function renderTree() {
    const hadFocus = treeEl.contains(document.activeElement);
    const rows = visibleRows();
    if (!rows.some(r => r.node.key === focusKey)) { focusKey = rows.length ? rows[0].node.key : null; }
    treeEl.replaceChildren(...rows.map(({ node, depth }) => rowEl(node, depth)));
    if (hadFocus) { const f = treeEl.querySelector('.row[tabindex="0"]'); if (f) { f.focus(); } }

    messageEl.replaceChildren();
    if (model.message === 'missing') {
        messageEl.append('No todo file found in this workspace.');
        const b = el('button', '', 'Create todo.md');
        b.onclick = () => vscode.postMessage({ type: 'createTodoFile' });
        messageEl.append(b);
    } else if (model.message) {
        messageEl.append(model.message);
    }
}

function rowEl(n, depth) {
    const row = el('div', `row${n.done ? ' done' : ''}${n.group ? ' group' : ''}`);
    row.setAttribute('role', 'treeitem');
    row.setAttribute('aria-level', String(depth + 1));
    row.tabIndex = n.key === focusKey ? 0 : -1;
    row.dataset.key = n.key;
    // 右クリックでVS Code標準のメニュー(package.jsonのwebview/context)を出し、対象行を渡す
    row.dataset.vscodeContext = JSON.stringify(n.group ? { preventDefaultContextMenuItems: true } : { webviewSection: 'task', line: n.line, preventDefaultContextMenuItems: true });
    row.style.paddingLeft = `${depth * 12 + 4}px`;

    const twisty = el('span', 'twisty');
    if (n.children.length) {
        const open = isOpen(n);
        row.setAttribute('aria-expanded', String(open));
        twisty.classList.toggle('open', open);
        twisty.append(icon('chevron'));
        twisty.onclick = e => { e.stopPropagation(); toggleCollapse(n); };
    }
    if (n.group) {
        const add = el('button', 'add');
        add.title = 'Add Task';
        add.setAttribute('aria-label', 'Add Task');
        add.append(icon('add'));
        add.onclick = e => { e.stopPropagation(); vscode.postMessage({ type: 'addToGroup', heading: n.label }); };
        row.append(twisty, el('span', 'text', n.label), el('span', 'spacer'), add, ...(n.desc ? [el('span', 'count', n.desc)] : []));
        row.onclick = () => { focusKey = n.key; toggleCollapse(n); };
        return row;
    }
    const box = el('input');
    box.type = 'checkbox';
    box.checked = n.done;
    box.setAttribute('aria-label', 'Completed');
    box.onclick = e => e.stopPropagation();
    box.onchange = () => vscode.postMessage({ type: 'toggle', line: n.line, done: box.checked });

    row.append(twisty, box);
    row.append(el('span', 'text', n.label));
    row.append(el('span', 'spacer'));
    if (n.priority) {
        const p = el('span', `prio${'ABC'.includes(n.priority) ? ` p${n.priority}` : ''}`, n.priority);
        p.title = `Priority ${n.priority}`;
        row.append(p);
    }
    if (n.desc) { row.append(el('span', `desc${n.overdue ? ' overdue' : ''}`, n.desc)); }

    row.onclick = () => { focusKey = n.key; vscode.postMessage({ type: 'open', line: n.line }); };
    row.onmouseenter = () => showPopSoon(row, n);
    row.onmouseleave = () => { suppressKey = null; hidePopSoon(); };
    // クリック(展開の矢印を含む)でポップアップを閉じ、その行から出るまで再表示しない。展開した中身を隠さないため
    row.onmousedown = () => { suppressKey = n.key; hidePop(); };
    return row;
}

function toggleCollapse(n) {
    const set = n.group ? collapsedGroups : filtering() ? flipped : expanded;
    if (set.has(n.key)) { set.delete(n.key); } else { set.add(n.key); }
    vscode.setState({ expanded: [...expanded], collapsedGroups: [...collapsedGroups] });
    renderTree();
}

treeEl.addEventListener('keydown', e => {
    const rows = visibleRows();
    const i = rows.findIndex(r => r.node.key === (e.target.dataset && e.target.dataset.key));
    if (i < 0) { return; }
    const { node, parent } = rows[i];
    const go = j => {
        const r = rows[Math.max(0, Math.min(rows.length - 1, j))];
        focusKey = r.node.key;
        renderTree();
        treeEl.querySelector('.row[tabindex="0"]').focus();
    };
    switch (e.key) {
        case 'ArrowDown': go(i + 1); break;
        case 'ArrowUp': go(i - 1); break;
        case 'Home': go(0); break;
        case 'End': go(rows.length - 1); break;
        case 'ArrowRight': if (node.children.length && !isOpen(node)) { toggleCollapse(node); } else if (node.children.length) { go(i + 1); } break;
        case 'ArrowLeft': if (node.children.length && isOpen(node)) { toggleCollapse(node); } else if (parent) { go(rows.findIndex(r => r.node === parent)); } break;
        case 'Enter': if (node.group) { toggleCollapse(node); } else { vscode.postMessage({ type: 'open', line: node.line }); } break;
        case ' ': if (node.group) { toggleCollapse(node); } else { vscode.postMessage({ type: 'toggle', line: node.line, done: !node.done }); } break;
        default: return;
    }
    e.preventDefault();
});

/* ---------- ホバーポップアップ(メモ内のURLはクリックで開ける) ---------- */
const pop = el('div');
pop.id = 'pop';
pop.hidden = true;
document.body.append(pop);
let showTimer, hideTimer;

const LINK = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|(https?:\/\/[^\s<>)\]]+)/g;
function linkify(text) {
    const out = [];
    let last = 0;
    for (const m of text.matchAll(LINK)) {
        if (m.index > last) { out.push(text.slice(last, m.index)); }
        const url = m[2] || m[3];
        const a = el('a', '', m[1] || url);
        a.href = url;
        a.title = url;
        a.onclick = e => { e.preventDefault(); vscode.postMessage({ type: 'openUrl', url }); };
        out.push(a);
        last = m.index + m[0].length;
    }
    if (last < text.length) { out.push(text.slice(last)); }
    return out;
}

let suppressKey = null;
function showPopSoon(row, n) {
    if (suppressKey === n.key) { return; }
    clearTimeout(hideTimer);
    clearTimeout(showTimer);
    const meta = [];
    if (n.due) { meta.push(['calendar', n.due, n.overdue]); }
    if (n.completedAt) { meta.push(['check', n.completedAt]); }
    meta.push(...n.meta.map(t => ['key', t]));
    const textEl = row.querySelector('.text');
    const truncated = textEl.scrollWidth > textEl.clientWidth;
    const pills = [...n.projects.map(v => `+${v}`), ...n.contexts.map(v => `@${v}`), ...n.tags.map(v => `#${v}`)];
    if (!meta.length && !pills.length && !n.notes.length && !truncated) { hidePop(); return; }

    showTimer = setTimeout(() => {
        const title = el('div', 'title', n.label);
        if (n.priority) {
            const p = el('span', `prio${'ABC'.includes(n.priority) ? ` p${n.priority}` : ''}`, n.priority);
            p.style.marginLeft = '6px';
            title.append(p);
        }
        pop.replaceChildren(title);
        if (pills.length) { const p = el('div', 'pills'); pills.forEach(t => p.append(el('span', 'pill', t))); pop.append(p); }
        if (meta.length) {
            const m = el('div', 'meta');
            meta.forEach(([name, text, late]) => { const r = el('div', `metarow${late ? ' overdue' : ''}`); r.append(icon(name), text); m.append(r); });
            pop.append(m);
        }
        if (n.notes.length) {
            pop.append(el('hr'));
            n.notes.forEach(t => { const d = el('div'); d.append(...linkify(t)); pop.append(d); });
        }
        pop.hidden = false;
        const r = row.getBoundingClientRect();
        const w = pop.offsetWidth, h = pop.offsetHeight;
        pop.style.left = `${Math.max(4, Math.min(r.left + 16, innerWidth - w - 4))}px`;
        pop.style.top = `${r.bottom + 2 + h <= innerHeight ? r.bottom + 2 : Math.max(4, r.top - h - 2)}px`;
    }, 450);
}
function hidePop() { clearTimeout(showTimer); pop.hidden = true; }
function hidePopSoon() { clearTimeout(showTimer); hideTimer = setTimeout(hidePop, 200); }
pop.onmouseenter = () => clearTimeout(hideTimer);
pop.onmouseleave = hidePopSoon;
treeEl.addEventListener('scroll', hidePop);
treeEl.addEventListener('contextmenu', hidePop);

/* ---------- 受信 ---------- */
window.addEventListener('message', ({ data }) => {
    if (data.type !== 'state') { return; }
    model = data;
    const key = JSON.stringify(model.filter);
    if (key !== filterKey) { flipped.clear(); filterKey = key; }
    // 入力中の文字列は拡張側のエコーで上書きしない
    if (document.activeElement !== queryEl) { queryEl.value = model.filter.query; }
    hidePop();
    renderBar();
    renderTree();
});

vscode.postMessage({ type: 'ready' });
