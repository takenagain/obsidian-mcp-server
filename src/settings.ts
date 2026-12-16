import { Notice, PluginSettingTab, Setting } from 'obsidian';
import type { App } from 'obsidian';
import type McpPlugin from './main';
import { DEFAULT_PORT, MAX_PORT, MIN_PORT, generateToken } from './types';

export class McpSettingTab extends PluginSettingTab {
    private portRestartTimeout: number | null = null;

    constructor(app: App, private readonly plugin: McpPlugin) {
        super(app, plugin);
    }

    display(): void {
        const { containerEl } = this;
        containerEl.empty();

        new Setting(containerEl)
            .setName('Server port')
            .setDesc(`Port on 127.0.0.1 (${MIN_PORT}-${MAX_PORT}). Default: ${DEFAULT_PORT}. The server restarts on change.`)
            .addText(text => text
                .setValue(String(this.plugin.settings.port))
                .onChange(async value => {
                    const port = Number(value);
                    if (!Number.isInteger(port) || port < MIN_PORT || port > MAX_PORT) return;
                    this.plugin.settings.port = port;
                    await this.plugin.saveSettings();
                    if (this.portRestartTimeout !== null) window.clearTimeout(this.portRestartTimeout);
                    this.portRestartTimeout = window.setTimeout(() => this.plugin.restartServer(), 1000);
                }));

        new Setting(containerEl)
            .setName('Auth token')
            .setDesc('Clients send it as the header "Authorization: Bearer <token>".')
            .addText(text => text.setValue(this.plugin.settings.authToken).setDisabled(true))
            .addExtraButton(button => button
                .setIcon('copy')
                .setTooltip('Copy token')
                .onClick(() => {
                    void navigator.clipboard.writeText(this.plugin.settings.authToken);
                    new Notice('Token copied');
                }));

        new Setting(containerEl)
            .setName('Regenerate token')
            .setDesc('Creates a new token. Clients using the old token stop working.')
            .addButton(button => button
                .setButtonText('Regenerate')
                .setWarning()
                .onClick(async () => {
                    this.plugin.settings.authToken = generateToken();
                    await this.plugin.saveSettings();
                    this.display();
                }));

        new Setting(containerEl)
            .setName('Blacklist')
            .setDesc('One rule per line. A path rule such as "Secret/" blocks every path that starts with it. A tag rule such as "#secret" blocks notes with that tag or a nested tag (#secret/...). Case is ignored.')
            .addTextArea(text => text
                .setPlaceholder('Secret/\n#private')
                .setValue(this.plugin.settings.blacklist)
                .onChange(async value => {
                    this.plugin.settings.blacklist = value;
                    await this.plugin.saveSettings();
                }));
    }
}
