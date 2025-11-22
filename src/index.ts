#!/usr/bin/env node

/**
 * UTCP Documentation MCP Server
 * Entry point
 */

import { UtcpDocumentationServer } from './server.js';

async function main() {
  try {
    const server = new UtcpDocumentationServer();
    await server.initialize();
    await server.run();
  } catch (error) {
    console.error('Fatal error:', error);
    process.exit(1);
  }
}

main();

