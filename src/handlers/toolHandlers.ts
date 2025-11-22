/**
 * Tool Handlers
 * Handlers for MCP tool calls
 */

import { DocumentationService } from '../services/documentation.js';
import { UtcpValidator } from '../services/validator.js';
import { UtcpGenerator } from '../services/generator.js';
import { OpenApiConverter } from '../services/converter.js';
import { getBestPracticesContent } from '../content/bestPractices.js';
import { config } from '../config/index.js';
import type {
  SearchDocsArgs,
  ValidateManualArgs,
  GenerateManualArgs,
  ConvertOpenApiArgs,
  GetExamplesArgs,
  GetBestPracticesArgs,
  ToolResponse,
} from '../types/handlers.js';

export class ToolHandlers {
  constructor(
    private docService: DocumentationService,
    private validator: UtcpValidator,
    private generator: UtcpGenerator,
    private converter: OpenApiConverter
  ) {}

  async searchDocs(args: SearchDocsArgs): Promise<ToolResponse> {
    const section = args.section === 'all' ? undefined : args.section;
    
    // Validate and clamp excerpt_length
    let excerptLength = args.excerpt_length || config.docs.defaultExcerptLength;
    excerptLength = Math.max(
      config.docs.minExcerptLength,
      Math.min(config.docs.maxExcerptLength, excerptLength)
    );
    
    const results = this.docService.search(
      args.query,
      section,
      args.limit || config.search.defaultLimit,
      excerptLength
    );

    if (results.length === 0) {
      return {
        content: [
          {
            type: 'text',
            text: `No results found for "${args.query}". Try different keywords or broader terms.`,
          },
        ],
      };
    }

    const formatted = results.map((doc, i) => {
      return `## Result ${i + 1}: ${doc.title}\n\n**Section:** ${doc.section}\n**Relevance:** ${doc.relevance}\n\n${doc.excerpt}\n\n---\n`;
    }).join('\n');

    // Get related documentation suggestions based on top result
    let relatedSection = '';
    if (results.length > 0) {
      const topResult = results[0];
      const relatedDocs = this.docService.getRelatedDocs(topResult.path, 3);
      
      if (relatedDocs.length > 0) {
        relatedSection = '\n\n## Related Documentation\n\n' + 
          relatedDocs.map(doc => `- **${doc.title}** (${doc.section}): ${doc.excerpt.substring(0, 150)}...`).join('\n');
      }
    }

    return {
      content: [
        {
          type: 'text',
          text: `# Search Results for "${args.query}"\n\nFound ${results.length} result(s):\n\n${formatted}${relatedSection}`,
        },
      ],
    };
  }

  async validateManual(args: ValidateManualArgs): Promise<ToolResponse> {
    const result = this.validator.validate(args.manual);

    if (result.valid) {
      return {
        content: [
          {
            type: 'text',
            text: '✅ **Valid UTCP Manual**\n\nThe manual passes all validation checks and conforms to UTCP v1.0.1 specification.',
          },
        ],
      };
    }

    const errorList = result.errors
      .filter(e => e.severity === 'error')
      .map(e => `- **${e.path}**: ${e.message}`)
      .join('\n');

    const warningList = result.errors
      .filter(e => e.severity === 'warning')
      .map(e => `- **${e.path}**: ${e.message}`)
      .join('\n');

    let response = '❌ **Invalid UTCP Manual**\n\n';
    
    if (errorList) {
      response += `## Errors\n${errorList}\n\n`;
    }
    
    if (warningList) {
      response += `## Warnings\n${warningList}\n`;
    }

    return {
      content: [
        {
          type: 'text',
          text: response,
        },
      ],
    };
  }

  async generateManual(args: GenerateManualArgs): Promise<ToolResponse> {
    // Map snake_case args to camelCase options
    const options = {
      toolName: args.tool_name,
      description: args.description,
      protocol: args.protocol,
      endpoint: args.endpoint,
      method: args.method,
      parameters: args.parameters,
      includeAuth: args.include_auth,
    };
    
    const manual = this.generator.generateManual(options);

    return {
      content: [
        {
          type: 'text',
          text: `# Generated UTCP Manual\n\n\`\`\`json\n${JSON.stringify(manual, null, 2)}\n\`\`\``,
        },
      ],
    };
  }

  async convertOpenApi(args: ConvertOpenApiArgs): Promise<ToolResponse> {
    // Validate OpenAPI spec (using any to avoid complex type mismatches)
    const validation = this.converter.validateOpenApiSpec(args.openapi_spec as any);
    
    if (!validation.valid) {
      return {
        content: [
          {
            type: 'text',
            text: `❌ **Invalid OpenAPI Specification**\n\n${validation.errors.map(e => `- ${e}`).join('\n')}`,
          },
        ],
        isError: true,
      };
    }

    const utcpManual = this.converter.convertToUtcp(args.openapi_spec as any);

    return {
      content: [
        {
          type: 'text',
          text: `# Converted UTCP Manual\n\nSuccessfully converted "${args.openapi_spec.info?.title || 'API'}" to UTCP format.\n\n**Tools generated:** ${utcpManual.tools.length}\n\n\`\`\`json\n${JSON.stringify(utcpManual, null, 2)}\n\`\`\``,
        },
      ],
    };
  }

  async getExamples(args: GetExamplesArgs): Promise<ToolResponse> {
    const example = this.generator.generateExampleManual(args.use_case);

    return {
      content: [
        {
          type: 'text',
          text: `# Example: ${args.use_case}\n\n\`\`\`json\n${JSON.stringify(example, null, 2)}\n\`\`\``,
        },
      ],
    };
  }

  async getBestPractices(args: GetBestPracticesArgs): Promise<ToolResponse> {
    const topic = args.topic || 'general';
    const practices = getBestPracticesContent(topic);

    return {
      content: [
        {
          type: 'text',
          text: practices,
        },
      ],
    };
  }
}

