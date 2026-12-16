import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';

suite('Extension', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '../../package.json'), 'utf8'));

    test('activates and registers every contributed command', async () => {
        const ext = vscode.extensions.getExtension(`${pkg.publisher}.${pkg.name}`);
        assert.ok(ext, 'extension is installed in the test host');
        await ext.activate();

        const registered = await vscode.commands.getCommands(true);
        const missing = (pkg.contributes.commands as { command: string }[])
            .map(c => c.command)
            .filter(id => !registered.includes(id));
        assert.deepStrictEqual(missing, []);
    });
});
