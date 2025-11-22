/**
 * Tool Handlers
 * Handlers for MCP tool calls
 */

import { DocumentationService } from '../services/documentation.js';
import { UtcpValidator } from '../services/validator.js';
import { UtcpGenerator } from '../services/generator.js';
import { OpenApiConverter } from '../services/converter.js';
import { RAGService } from '../services/rag-service.js';
import { UtcpAgent } from '../services/utcp-agent.js';
import { getBestPracticesContent } from '../content/bestPractices.js';
import { config } from '../config/index.js';
import type {
  SearchDocsArgs,
  ValidateManualArgs,
  GenerateManualArgs,
  ConvertOpenApiArgs,
  GetExamplesArgs,
  GetBestPracticesArgs,
  AskExpertArgs,
  SemanticSearchArgs,
  ToolResponse,
} from '../types/handlers.js';

export class ToolHandlers {
  private agent: UtcpAgent;
  private ragService: RAGService;

  constructor(
    private docService: DocumentationService,
    private validator: UtcpValidator,
    private generator: UtcpGenerator,
    private converter: OpenApiConverter
  ) {
    // Initialize RAG service for semantic search
    this.ragService = new RAGService(docService);
    
    // Initialize agent with RAG service
    this.agent = new UtcpAgent(this.ragService, generator);
  }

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

  async askExpert(args: AskExpertArgs): Promise<ToolResponse> {
    try {
      const response = await this.agent.ask(
        args.question,
        args.conversation_history,
        args.performance_mode
      );

      // Format the response
      let text = response.answer;

      // Add performance metadata
      if (response.performanceMode && response.promptTokensEstimate) {
        text += `\n\n---\n\n_Mode: ${response.performanceMode} | Estimated prompt tokens: ~${response.promptTokensEstimate.toLocaleString()}_\n`;
      }

      // Add sources at the end
      if (response.sources.length > 0) {
        text += '\n\n---\n\n### 📚 Sources\n\n';
        response.sources.forEach((source, i) => {
          text += `${i + 1}. **${source.title}** (${source.section}) - Relevance: ${source.relevance.toFixed(1)}\n`;
        });
      }

      // Add examples if any
      if (response.examples && response.examples.length > 0) {
        text += '\n\n### 💡 Examples\n\n';
        response.examples.forEach((example, i) => {
          text += `**${i + 1}. ${example.title}**\n\n\`\`\`json\n${JSON.stringify(example.manual, null, 2)}\n\`\`\`\n\n`;
        });
      }

      return {
        content: [
          {
            type: 'text',
            text,
          },
        ],
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return {
        content: [
          {
            type: 'text',
            text: `❌ **Error**: ${errorMessage}\n\nIf you're missing an OpenAI API key, set the OPENAI_API_KEY environment variable.`,
          },
        ],
        isError: true,
      };
    }
  }

  async semanticSearch(args: SemanticSearchArgs): Promise<ToolResponse> {
    try {
      const results = await this.ragService.search(args.query, {
        limit: args.limit || config.search.defaultLimit,
        excerptLength: args.excerpt_length || config.docs.defaultExcerptLength,
        section: args.section,
        minRelevance: args.min_relevance || 0,
      });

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
        const reasonsText = doc.matchReasons.length > 0 
          ? `\n**Match Reasons:** ${doc.matchReasons.join(', ')}`
          : '';
        
        return `## Result ${i + 1}: ${doc.title}\n\n**Section:** ${doc.section}\n**Semantic Score:** ${doc.semanticScore.toFixed(1)}${reasonsText}\n\n${doc.excerpt}\n\n---\n`;
      }).join('\n');

      return {
        content: [
          {
            type: 'text',
            text: `# Semantic Search Results for "${args.query}"\n\nFound ${results.length} result(s) using advanced RAG:\n\n${formatted}`,
          },
        ],
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      return {
        content: [
          {
            type: 'text',
            text: `❌ **Error**: ${errorMessage}`,
          },
        ],
        isError: true,
      };
    }
  }

  /**
   * Expose RAG service for other tools to use
   */
  getRagService(): RAGService {
    return this.ragService;
  }
}

