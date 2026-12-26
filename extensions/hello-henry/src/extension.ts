/*---------------------------------------------------------------------------------------------
 *  OpenCursor. MIT License.
 *--------------------------------------------------------------------------------------------*/

import * as vscode from 'vscode';
import type { Services } from './services';
import { createProviderRegistry } from './providers/registry';
import { createPendingEdits } from './edits/pendingEdits';
import { createCheckpoints } from './edits/checkpoints';
import { createMcpManager } from './mcp/manager';
import { createCodebaseIndex } from './indexing/index';
import { createContextService } from './context/service';
import { createCliAgents } from './cliAgents/index';
import { killAllClis } from './cliAgents/util';
import { createChatController } from './agent/chatController';
import { registerTab } from './tab/provider';
import { registerInlineEdit } from './inline/inlineEdit';
import { registerTerminalCmdK } from './terminal/cmdK';
import { registerCommitMessage } from './scm/commitMessage';
import { registerSettings } from './settings/panel';
import { registerImporter } from './migrate/importer';
import { FreeModelsPanel } from './connect/freePanel';
import { readEffort, setEffort } from './agent/env';
import type { Effort } from './shared/protocol';

let chatHost: ReturnType<typeof createChatController> | undefined;

export function activate(ctx: vscode.ExtensionContext): void {
	const registry = createProviderRegistry(ctx);
	const pendingEdits = createPendingEdits(ctx);
	const checkpoints = createCheckpoints(ctx, { onRestore: uris => pendingEdits.forget(uris) });
	const services: Services = {
		registry,
		pendingEdits,
		checkpoints,
		mcp: createMcpManager(ctx),
		index: createCodebaseIndex(ctx, registry),
		context: createContextService(ctx),
		cli: createCliAgents(ctx),
	};

	const chat = createChatController(ctx, services);
	chatHost = chat;
	registerInlineEdit(ctx, services);
	registerTab(ctx, services);
	registerTerminalCmdK(ctx, services);
	registerCommitMessage(ctx, services);
	registerSettings(ctx, services);
	registerImporter(ctx);
	// HelloHenry is a personal build: no update checks, install count, news feed or problem reports go to the
	// upstream project's servers. The commands stay registered so menus and buttons that call them still answer.
	const personal = (what: string) => () => void vscode.window.showInformationMessage(`${what} is turned off in this personal build of HelloHenry.`);
	ctx.subscriptions.push(
		vscode.commands.registerCommand('helloHenry.reportProblem', personal('Sending problem reports')),
	);
	ctx.subscriptions.push(vscode.commands.registerCommand('helloHenry.setEffort', async () => {
		const cur = readEffort();
		const levels: { id: Effort; label: string; detail: string }[] = [
			{ id: 'auto', label: 'Auto', detail: "Each model's own default, a middle level on API models; Claude Code, Codex and OpenCode keep theirs" },
			{ id: 'off', label: 'Off', detail: 'No thinking' },
			{ id: 'low', label: 'Low', detail: 'Short thinking, faster answers' },
			{ id: 'medium', label: 'Medium', detail: 'A middle amount of thinking' },
			{ id: 'high', label: 'High', detail: 'Long thinking for harder work' },
			{ id: 'max', label: 'Max', detail: 'The most the model allows' },
		];
		const pick = await vscode.window.showQuickPick(levels.map(l => ({ ...l, description: l.id === cur ? 'current' : undefined })), { title: 'Thinking effort', placeHolder: 'How hard models think before answering' });
		if (pick) { await setEffort(pick.id); }
	}));

	const free = new FreeModelsPanel(ctx, services, { activeModel: () => chat.activeModelId(), useModel: id => chat.useModel(id) });
	ctx.subscriptions.push(free,
		vscode.commands.registerCommand('helloHenry.freeModels.open', (o?: { install?: boolean; local?: boolean }) => free.open(o)),
		vscode.commands.registerCommand('helloHenry.localModels.open', () => free.open({ local: true })));
}

export function deactivate(): Thenable<void> {
	killAllClis();
	// VS Code waits a moment for this, so a turn cut off by closing the window still reaches the disk
	return chatHost?.flush() ?? Promise.resolve();
}
