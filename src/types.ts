import { randomBytes } from 'crypto';

export interface McpPluginSettings {
    port: number;
    authToken: string;
    blacklist: string;
}

export const DEFAULT_PORT = 27123;
export const MIN_PORT = 1024;
export const MAX_PORT = 65535;

export const DEFAULT_SETTINGS: McpPluginSettings = {
    port: DEFAULT_PORT,
    authToken: '',
    blacklist: 'Secret/\n#secret',
};

export function isValidPort(value: unknown): value is number {
    return typeof value === 'number' && Number.isInteger(value) && value >= MIN_PORT && value <= MAX_PORT;
}

/** Tokens are 64 lowercase hex characters (32 random bytes). */
export function isValidToken(value: unknown): value is string {
    return typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);
}

export function generateToken(): string {
    return randomBytes(32).toString('hex');
}
