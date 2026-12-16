import { Plugin } from 'obsidian';
import { McpHttpServer } from './server';
import { McpSettingTab } from './settings';
import { parseBlacklist } from './security';
import type { AccessRules } from './security';
import { DEFAULT_SETTINGS, generateToken, isValidPort, isValidToken } from './types';
import type { McpPluginSettings } from './types';
import { VaultAccess } from './vault-access';

export default class McpPlugin extends Plugin {
    settings: McpPluginSettings = { ...DEFAULT_SETTINGS };
    vaultAccess!: VaultAccess;
    private rules: AccessRules = parseBlacklist(DEFAULT_SETTINGS.blacklist);
    private mcpServer!: McpHttpServer;

    async onload(): Promise<void> {
        await this.loadSettings();
        this.vaultAccess = new VaultAccess(this.app, () => this.rules);
        this.mcpServer = new McpHttpServer(this);
        this.addSettingTab(new McpSettingTab(this.app, this));
        this.mcpServer.start();
    }

    onunload(): void {
        this.mcpServer.stop();
    }

    async loadSettings(): Promise<void> {
        const raw: unknown = await this.loadData();
        const data = (raw !== null && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof McpPluginSettings, unknown>>;
        this.settings = {
            port: isValidPort(data.port) ? data.port : DEFAULT_SETTINGS.port,
            authToken: isValidToken(data.authToken) ? data.authToken : '',
            blacklist: typeof data.blacklist === 'string' ? data.blacklist : DEFAULT_SETTINGS.blacklist,
        };
        this.rules = parseBlacklist(this.settings.blacklist);
        if (!this.settings.authToken) {
            this.settings.authToken = generateToken();
            await this.saveSettings();
        }
    }

    async saveSettings(): Promise<void> {
        this.rules = parseBlacklist(this.settings.blacklist);
        await this.saveData({ ...this.settings });
    }

    restartServer(): void {
        this.mcpServer.start();
    }
}
