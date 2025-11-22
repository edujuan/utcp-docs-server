/**
 * Resource Handlers
 * Handlers for MCP resource requests
 */

import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { DocumentationService } from '../services/documentation.js';
import { UtcpGenerator } from '../services/generator.js';
import { getBestPracticesContent, type BestPracticeTopic } from '../content/bestPractices.js';
import type { ResourceResponse } from '../types/handlers.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export class ResourceHandlers {
  constructor(
    private docService: DocumentationService,
    private generator: UtcpGenerator
  ) {}

  async readResource(uri: string): Promise<ResourceResponse> {
    if (uri === 'utcp://docs/full') {
      return this.getFullDocumentation(uri);
    }

    if (uri === 'utcp://schema/manual') {
      return this.getSchema(uri);
    }

    if (uri.startsWith('utcp://examples/')) {
      return this.getExample(uri);
    }

    if (uri.startsWith('utcp://best-practices/')) {
      return this.getBestPractices(uri);
    }

    if (uri.startsWith('utcp://docs/')) {
      return this.getDocsBySection(uri);
    }

    throw new Error(`Unknown resource URI: ${uri}`);
  }

  private async getFullDocumentation(uri: string): Promise<ResourceResponse> {
    const content = this.docService.getFullDocumentation();
    return {
      contents: [
        {
          uri,
          mimeType: 'text/markdown',
          text: content,
        },
      ],
    };
  }

  private async getSchema(uri: string): Promise<ResourceResponse> {
    const schemaPath = join(__dirname, '../schemas/utcp-manual.schema.json');
    const schema = readFileSync(schemaPath, 'utf-8');

    return {
      contents: [
        {
          uri,
          mimeType: 'application/json',
          text: schema,
        },
      ],
    };
  }

  private async getExample(uri: string): Promise<ResourceResponse> {
    const useCase = uri.replace('utcp://examples/', '') as 'weather' | 'github' | 'database' | 'cli-tool';
    const example = this.generator.generateExampleManual(useCase);

    return {
      contents: [
        {
          uri,
          mimeType: 'application/json',
          text: JSON.stringify(example, null, 2),
        },
      ],
    };
  }

  private async getBestPractices(uri: string): Promise<ResourceResponse> {
    const topic = uri.replace('utcp://best-practices/', '') as BestPracticeTopic;
    const practices = getBestPracticesContent(topic);

    return {
      contents: [
        {
          uri,
          mimeType: 'text/markdown',
          text: practices,
        },
      ],
    };
  }

  private async getDocsBySection(uri: string): Promise<ResourceResponse> {
    const section = uri.replace('utcp://docs/', '');
    const docs = this.docService.searchByTopic(section);
    
    if (docs.length > 0) {
      const content = docs.map(d => `# ${d.title}\n\n${d.content}`).join('\n\n---\n\n');
      return {
        contents: [
          {
            uri,
            mimeType: 'text/markdown',
            text: content,
          },
        ],
      };
    }

    throw new Error(`No documentation found for section: ${section}`);
  }
}

