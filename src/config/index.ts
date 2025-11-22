/**
 * Configuration Management
 * Centralized configuration for the MCP server
 */

export interface ServerConfig {
  name: string;
  version: string;
}

export interface DocsConfig {
  path: string;
  maxExcerptLength: number;
  minExcerptLength: number;
  defaultExcerptLength: number;
}

export interface SearchConfig {
  defaultLimit: number;
  maxLimit: number;
}

export interface Config {
  server: ServerConfig;
  docs: DocsConfig;
  search: SearchConfig;
}

export const loadConfig = (): Config => {
  return {
    server: {
      name: process.env.SERVER_NAME || 'utcp-docs',
      version: process.env.SERVER_VERSION || '1.0.0',
    },
    docs: {
      path: process.env.DOCS_PATH || '.',
      maxExcerptLength: 2000,
      minExcerptLength: 200,
      defaultExcerptLength: 700,
    },
    search: {
      defaultLimit: 5,
      maxLimit: 15,
    },
  };
};

// Export a singleton instance
export const config = loadConfig();

