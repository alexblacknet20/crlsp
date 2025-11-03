/**
 * Configuration Management for Crystal Language Server
 * Handles loading, validation, and management of server configuration
 */

import { CrystalLSPConfig } from '../types/crystal';
import { promises as fs } from 'fs';
import { join, dirname } from 'path';

export interface ConfigLoaderOptions {
  configPath?: string;
  workspaceRoot?: string;
  enableWatching?: boolean;
}

export interface ConfigSchema {
  [key: string]: {
    type: 'string' | 'number' | 'boolean' | 'array' | 'object';
    required?: boolean;
    default?: any;
    validate?: (value: any) => boolean | string;
  };
}

export class ConfigManager {
  private config: CrystalLSPConfig;
  private configPath?: string;
  private workspaceRoot?: string;
  private watchers: Set<() => void> = new Set();

  constructor(options: ConfigLoaderOptions = {}) {
    this.configPath = options.configPath;
    this.workspaceRoot = options.workspaceRoot;
    this.config = this.getDefaultConfig();

    if (options.enableWatching && this.configPath) {
      this.setupConfigWatcher();
    }
  }

  /**
   * Load configuration from file and merge with defaults
   */
  async loadConfig(): Promise<CrystalLSPConfig> {
    const userConfig = await this.loadUserConfig();
    const workspaceConfig = await this.loadWorkspaceConfig();

    // Merge configurations with precedence: user > workspace > defaults
    this.config = this.mergeConfigs(this.config, workspaceConfig, userConfig);

    console.log('[ConfigManager] Configuration loaded successfully');
    return this.config;
  }

  /**
   * Get current configuration
   */
  getConfig(): CrystalLSPConfig {
    return { ...this.config };
  }

  /**
   * Update configuration
   */
  updateConfig(updates: Partial<CrystalLSPConfig>): void {
    const oldConfig = { ...this.config };
    this.config = this.mergeConfigs(this.config, updates);

    // Validate updated configuration
    const validation = this.validateConfig(this.config);
    if (!validation.valid) {
      this.config = oldConfig; // Revert on validation error
      throw new Error(`Invalid configuration: ${validation.errors.join(', ')}`);
    }

    this.notifyWatchers();
    console.log('[ConfigManager] Configuration updated');
  }

  /**
   * Get specific configuration section
   */
  getSection<K extends keyof CrystalLSPConfig>(section: K): CrystalLSPConfig[K] {
    return { ...this.config[section] };
  }

  /**
   * Update specific configuration section
   */
  updateSection<K extends keyof CrystalLSPConfig>(
    section: K,
    updates: Partial<CrystalLSPConfig[K]>
  ): void {
    this.updateConfig({ [section]: { ...this.config[section], ...updates } } as any);
  }

  /**
   * Reset configuration to defaults
   */
  resetToDefaults(): void {
    this.config = this.getDefaultConfig();
    this.notifyWatchers();
    console.log('[ConfigManager] Configuration reset to defaults');
  }

  /**
   * Save current configuration to file
   */
  async saveConfig(path?: string): Promise<void> {
    const savePath = path || this.configPath || this.getDefaultConfigPath();
    const configDir = dirname(savePath);

    try {
      await fs.mkdir(configDir, { recursive: true });
      const configJson = JSON.stringify(this.config, null, 2);
      await fs.writeFile(savePath, configJson, 'utf-8');
      console.log(`[ConfigManager] Configuration saved to: ${savePath}`);
    } catch (error) {
      console.error('[ConfigManager] Failed to save configuration:', error);
      throw error;
    }
  }

  /**
   * Subscribe to configuration changes
   */
  onChange(callback: () => void): () => void {
    this.watchers.add(callback);
    return () => this.watchers.delete(callback);
  }

  /**
   * Validate current configuration
   */
  validate(): { valid: boolean; errors: string[] } {
    return this.validateConfig(this.config);
  }

  /**
   * Get configuration schema for validation
   */
  private getSchema(): ConfigSchema {
    return {
      'files.include': {
        type: 'array',
        required: true,
        default: ['**/*.cr', '**/*.ecr']
      },
      'files.exclude': {
        type: 'array',
        required: true,
        default: ['**/node_modules/**', '**/build/**', '**/.git/**']
      },
      'files.maxFileSize': {
        type: 'number',
        required: true,
        default: 1024 * 1024,
        validate: (value) => value > 0 && value <= 10 * 1024 * 1024
      },
      'files.watchFiles': {
        type: 'boolean',
        required: true,
        default: true
      },
      'analysis.enableTypeChecking': {
        type: 'boolean',
        required: true,
        default: true
      },
      'analysis.enableDiagnostics': {
        type: 'boolean',
        required: true,
        default: true
      },
      'analysis.diagnosticDelay': {
        type: 'number',
        required: true,
        default: 300,
        validate: (value) => value >= 0 && value <= 5000
      },
      'analysis.enableIncremental': {
        type: 'boolean',
        required: true,
        default: true
      },
      'performance.maxConcurrentAnalyses': {
        type: 'number',
        required: true,
        default: 4,
        validate: (value) => value > 0 && value <= 16
      },
      'performance.cacheSize': {
        type: 'number',
        required: true,
        default: 10000,
        validate: (value) => value >= 0
      },
      'performance.analysisTimeout': {
        type: 'number',
        required: true,
        default: 30000,
        validate: (value) => value > 0
      },
      'stdlib.coverageTier': {
        type: 'string',
        required: true,
        default: 'core',
        validate: (value) => ['core', 'common', 'extended', 'complete'].includes(value)
      },
      'stdlib.autoUpdate': {
        type: 'boolean',
        required: true,
        default: true
      },
      'stdlib.customPaths': {
        type: 'array',
        required: true,
        default: []
      },
      'ecr.enableAnalysis': {
        type: 'boolean',
        required: true,
        default: true
      },
      'ecr.inferOutputType': {
        type: 'boolean',
        required: true,
        default: true
      },
      'ecr.variableTracking': {
        type: 'boolean',
        required: true,
        default: true
      }
    };
  }

  /**
   * Get default configuration
   */
  private getDefaultConfig(): CrystalLSPConfig {
    const schema = this.getSchema();
    const config: any = {};

    for (const [key, schemaItem] of Object.entries(schema)) {
      const parts = key.split('.');
      let current = config;

      for (let i = 0; i < parts.length - 1; i++) {
        if (!current[parts[i]]) {
          current[parts[i]] = {};
        }
        current = current[parts[i]];
      }

      current[parts[parts.length - 1]] = schemaItem.default;
    }

    return config as CrystalLSPConfig;
  }

  /**
   * Load user configuration from config file
   */
  private async loadUserConfig(): Promise<Partial<CrystalLSPConfig>> {
    const configPath = this.configPath || this.findConfigFile();

    if (!configPath) {
      return {};
    }

    try {
      const content = await fs.readFile(configPath, 'utf-8');
      const config = JSON.parse(content);
      console.log(`[ConfigManager] Loaded user config from: ${configPath}`);
      return config;
    } catch (error) {
      console.warn(`[ConfigManager] Failed to load user config from ${configPath}:`, error);
      return {};
    }
  }

  /**
   * Load workspace-specific configuration
   */
  private async loadWorkspaceConfig(): Promise<Partial<CrystalLSPConfig>> {
    if (!this.workspaceRoot) {
      return {};
    }

    const workspaceConfigPath = join(this.workspaceRoot, '.crystallsp', 'config.json');

    try {
      const content = await fs.readFile(workspaceConfigPath, 'utf-8');
      const config = JSON.parse(content);
      console.log(`[ConfigManager] Loaded workspace config from: ${workspaceConfigPath}`);
      return config;
    } catch (error) {
      console.log(`[ConfigManager] No workspace config found at: ${workspaceConfigPath}`);
      return {};
    }
  }

  /**
   * Find configuration file in standard locations
   */
  private findConfigFile(): string | undefined {
    const locations = [
      '.crystallsp.json',
      '.crystallsp/config.json',
      'crystallsp.config.json',
      'crystal-lsp.config.json'
    ];

    // In a real implementation, we would check each location
    // For now, return undefined to use defaults
    return undefined;
  }

  /**
   * Get default configuration file path
   */
  private getDefaultConfigPath(): string {
    return this.workspaceRoot
      ? join(this.workspaceRoot, '.crystallsp', 'config.json')
      : '.crystallsp.json';
  }

  /**
   * Merge multiple configurations
   */
  private mergeConfigs(...configs: Partial<CrystalLSPConfig>[]): CrystalLSPConfig {
    return configs.reduce((merged, config) => {
      if (!config) return merged;

      return this.deepMerge(merged, config);
    }, this.getDefaultConfig());
  }

  /**
   * Deep merge two objects
   */
  private deepMerge(target: any, source: any): any {
    const result = { ...target };

    for (const key in source) {
      if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
        result[key] = this.deepMerge(result[key] || {}, source[key]);
      } else {
        result[key] = source[key];
      }
    }

    return result;
  }

  /**
   * Validate configuration against schema
   */
  private validateConfig(config: CrystalLSPConfig): { valid: boolean; errors: string[] } {
    const schema = this.getSchema();
    const errors: string[] = [];

    for (const [key, schemaItem] of Object.entries(schema)) {
      const parts = key.split('.');
      let current = config;

      // Navigate to the property
      for (const part of parts) {
        if (current && typeof current === 'object' && part in current) {
          current = current[part];
        } else {
          if (schemaItem.required) {
            errors.push(`Required property '${key}' is missing`);
          }
          break;
        }
      }

      // Validate the property value if it exists
      if (current !== undefined) {
        // Type validation
        const expectedType = schemaItem.type;
        const actualType = Array.isArray(current) ? 'array' : typeof current;

        if (actualType !== expectedType) {
          errors.push(`Property '${key}' should be of type ${expectedType}, but got ${actualType}`);
          continue;
        }

        // Custom validation
        if (schemaItem.validate) {
          const validationResult = schemaItem.validate(current);
          if (validationResult !== true) {
            errors.push(`Property '${key}' validation failed: ${validationResult}`);
          }
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * Setup file system watcher for configuration changes
   */
  private setupConfigWatcher(): void {
    if (!this.configPath) return;

    // In a real implementation, we would use fs.watch or chokidar
    // For now, this is a placeholder
    console.log(`[ConfigManager] Watching for config changes in: ${this.configPath}`);
  }

  /**
   * Notify all configuration watchers
   */
  private notifyWatchers(): void {
    for (const watcher of this.watchers) {
      try {
        watcher();
      } catch (error) {
        console.error('[ConfigManager] Error in config watcher:', error);
      }
    }
  }
}

/**
 * Global configuration manager instance
 */
export const globalConfig = new ConfigManager();

/**
 * Initialize global configuration
 */
export async function initializeConfig(options?: ConfigLoaderOptions): Promise<CrystalLSPConfig> {
  return globalConfig.loadConfig();
}