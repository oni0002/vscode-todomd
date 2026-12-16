// 値はファイル由来なので、DOMはtextContentだけで組み立てる
const vscode = acquireVsCodeApi();
const KINDS = [
    { key: 'projects', symbol: '+' },
    { key: 'contexts', symbol: '@' },
    { key: 'tags', symbol: '#' },
];
let filter = { query: '', projects: [], contexts: [], tags: [], overdue: false };

const queryEl = document.getElementById('query');
const clearEl = document.getElementById('clear');
const filterEl = document.getElementById('filter');
const chipsEl = document.getElementById('chips');

function send() {
    vscode.postMessage({ type: 'change', filter: { ...filter, query: queryEl.value } });
}

function update(patch) {
    filter = { ...filter, ...patch };
    render();
    send();
}

function toggleValue(key, value) {
    update({ [key]: filter[key].filter(v => v !== value) });
}

function chip(text, onclick) {
    const b = document.createElement('button');
    b.textContent = `${text} ×`;
    b.title = 'Remove';
    b.onclick = onclick;
    return b;
}

function render() {
    clearEl.hidden = queryEl.value === '';
    const hasFilter = filter.overdue || KINDS.some(k => filter[k.key].length > 0);
    filterEl.classList.toggle('active', hasFilter);

    const chips = [];
    for (const k of KINDS) {
        for (const value of filter[k.key]) {
            chips.push(chip(`${k.symbol}${value}`, () => toggleValue(k.key, value)));
        }
    }
    if (filter.overdue) { chips.push(chip('Overdue', () => update({ overdue: false }))); }
    chipsEl.replaceChildren(...chips);
}

let timer;
queryEl.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(send, 150);
    render();
});
clearEl.onclick = () => { queryEl.value = ''; queryEl.focus(); render(); send(); };
filterEl.onclick = () => vscode.postMessage({ type: 'openMenu' });

window.addEventListener('message', ({ data }) => {
    if (data.type !== 'state') { return; }
    filter = data.filter;
    // 入力中の文字列は拡張側のエコーで上書きしない
    if (document.activeElement !== queryEl) { queryEl.value = filter.query; }
    render();
});

vscode.postMessage({ type: 'ready' });
