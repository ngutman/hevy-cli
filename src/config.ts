import fs from "fs/promises";
import path from "path";
import os from "os";

export const CONFIG_DIR = path.join(os.homedir(), ".config", "hevy-cli");
export const CONFIG_FILE = path.join(CONFIG_DIR, "config.json");

export function getConfigDir(): string {
  return process.env.HEVY_CONFIG_DIR || CONFIG_DIR;
}

export function getConfigFile(): string {
  return path.join(getConfigDir(), "config.json");
}

export type Config = {
  apiKey?: string;
};

export async function readConfig(): Promise<Config> {
  try {
    const raw = await fs.readFile(getConfigFile(), "utf8");
    return JSON.parse(raw) as Config;
  } catch (error) {
    const nodeError = error as NodeJS.ErrnoException;
    if (nodeError.code === "ENOENT") {
      return {};
    }
    throw error;
  }
}

export async function writeConfig(config: Config): Promise<void> {
  const dir = getConfigDir();
  const file = getConfigFile();
  await fs.mkdir(dir, { recursive: true, mode: 0o700 });
  await fs.chmod(dir, 0o700);
  await fs.writeFile(file, JSON.stringify(config, null, 2), { encoding: "utf8", mode: 0o600 });
  await fs.chmod(file, 0o600);
}

export async function setApiKey(apiKey: string): Promise<void> {
  const config = await readConfig();
  config.apiKey = apiKey;
  await writeConfig(config);
}

export async function clearApiKey(): Promise<void> {
  await writeConfig({});
}

export async function getApiKey(): Promise<{ apiKey?: string; source: "env" | "config" | "missing" }> {
  const envKey = process.env.HEVY_API_KEY;
  if (envKey) {
    return { apiKey: envKey, source: "env" };
  }
  const config = await readConfig();
  if (config.apiKey) {
    return { apiKey: config.apiKey, source: "config" };
  }
  return { apiKey: undefined, source: "missing" };
}
