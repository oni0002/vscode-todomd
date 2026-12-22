import * as vscode from 'vscode';
import { Config } from '../core/config';
import { scanHighlights } from '../core/highlight';

const legend = new vscode.SemanticTokensLegend(['todoMarker', 'todoMeta']);

// 文法の注入やスニペットは対象ファイルを絞れないので、todoファイルだけにプロバイダーで色を付ける。
// 色は package.json の semanticTokenScopes でテーマのscope(comment など)に対応させ、固定色を持たない
export function setupSemanticTokens(context: vscode.ExtensionContext, config: Config) {
    const changed = new vscode.EventEmitter<void>();
    let registration: vscode.Disposable | undefined;

    const register = () => {
        registration?.dispose();
        registration = vscode.languages.registerDocumentSemanticTokensProvider(
            { language: 'markdown', pattern: `**/${config.todoFile}` },
            {
                onDidChangeSemanticTokens: changed.event,
                provideDocumentSemanticTokens(doc) {
                    const lines = Array.from({ length: doc.lineCount }, (_, i) => doc.lineAt(i).text);
                    const { markers, meta } = scanHighlights(lines, config.metadataKeys || []);
                    const builder = new vscode.SemanticTokensBuilder(legend);
                    markers.forEach(s => builder.push(s.line, s.start, s.end - s.start, 0));
                    meta.forEach(s => builder.push(s.line, s.start, s.end - s.start, 1));
                    return builder.build();
                },
            },
            legend,
        );
    };
    register();

    context.subscriptions.push(
        changed,
        { dispose: () => registration?.dispose() },
        config.onDidChangeConfig(() => { register(); changed.fire(); }),
    );
}
