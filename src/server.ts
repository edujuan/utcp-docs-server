/**
 * UTCP Documentation MCP Server
 * Main server implementation
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

import { DocumentationService } from './services/documentation.js';
import { UtcpValidator } from './services/validator.js';
import { UtcpGenerator } from './services/generator.js';
import { OpenApiConverter } from './services/converter.js';

export class UtcpDocumentationServer {
  private server: Server;
  private docService: DocumentationService;
  private validator: UtcpValidator;
  private generator: UtcpGenerator;
  private converter: OpenApiConverter;

  constructor() {
    this.server = new Server(
      {
        name: process.env.SERVER_NAME || 'utcp-docs',
        version: process.env.SERVER_VERSION || '1.0.0',
      },
      {
        capabilities: {
          tools: {},
          resources: {},
        },
      }
    );

    // Initialize services
    const docsPath = process.env.DOCS_PATH || '.';
    this.docService = new DocumentationService(docsPath);
    this.validator = new UtcpValidator();
    this.generator = new UtcpGenerator();
    this.converter = new OpenApiConverter();

    this.setupHandlers();
  }

  async initialize() {
    await this.docService.initialize();
    console.error('UTCP Documentation MCP Server initialized');
  }

  private setupHandlers() {
    // List available tools
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      return {
        tools: [
          {
            name: 'search_utcp_docs',
            description: 'Search UTCP documentation for specific topics, protocols, or concepts. Returns relevant documentation sections with excerpts.',
            inputSchema: {
              type: 'object',
              properties: {
                query: {
                  type: 'string',
                  description: 'Search query (e.g., "http protocol", "authentication", "cli tools")',
                },
                section: {
                  type: 'string',
                  enum: ['introduction', 'protocols', 'guides', 'api', 'all'],
                  description: 'Optional: Limit search to specific documentation section',
                },
                limit: {
                  type: 'number',
                  description: 'Maximum number of results to return (default: 5, max: 15)',
                  default: 5,
                },
                excerpt_length: {
                  type: 'number',
                  description: 'Length of excerpt in characters (default: 700, min: 200, max: 2000). Use larger values for more context.',
                  default: 700,
                },
              },
              required: ['query'],
            },
          },
          {
            name: 'validate_utcp_manual',
            description: 'Validate a UTCP manual against the v1.0.1 specification. Returns validation errors and warnings.',
            inputSchema: {
              type: 'object',
              properties: {
                manual: {
                  type: 'object',
                  description: 'The UTCP manual JSON object to validate',
                },
              },
              required: ['manual'],
            },
          },
          {
            name: 'generate_utcp_manual',
            description: 'Generate a UTCP manual template for a specific protocol (HTTP, CLI, MCP, SSE, Streamable HTTP)',
            inputSchema: {
              type: 'object',
              properties: {
                tool_name: {
                  type: 'string',
                  description: 'Tool name (snake_case)',
                },
                description: {
                  type: 'string',
                  description: 'Tool description (what it does)',
                },
                protocol: {
                  type: 'string',
                  enum: ['http', 'cli', 'mcp', 'sse', 'streamable_http'],
                  description: 'Communication protocol type',
                },
                endpoint: {
                  type: 'string',
                  description: 'API endpoint URL (for HTTP/MCP protocols)',
                },
                method: {
                  type: 'string',
                  enum: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
                  description: 'HTTP method (for HTTP protocols)',
                },
                parameters: {
                  type: 'object',
                  description: 'Tool parameters definition',
                },
                include_auth: {
                  type: 'boolean',
                  description: 'Include authentication section',
                  default: false,
                },
              },
              required: ['tool_name', 'description', 'protocol'],
            },
          },
          {
            name: 'convert_openapi_to_utcp',
            description: 'Convert an OpenAPI 3.0 specification to a UTCP manual. Automatically maps endpoints, parameters, and authentication.',
            inputSchema: {
              type: 'object',
              properties: {
                openapi_spec: {
                  type: 'object',
                  description: 'OpenAPI 3.0 specification JSON',
                },
              },
              required: ['openapi_spec'],
            },
          },
          {
            name: 'get_utcp_examples',
            description: 'Get example UTCP manuals for common use cases (weather API, GitHub API, database, CLI tools)',
            inputSchema: {
              type: 'object',
              properties: {
                use_case: {
                  type: 'string',
                  enum: ['weather', 'github', 'database', 'cli-tool'],
                  description: 'Example use case to generate',
                },
              },
              required: ['use_case'],
            },
          },
          {
            name: 'get_best_practices',
            description: 'Get UTCP best practices and recommendations for implementation',
            inputSchema: {
              type: 'object',
              properties: {
                topic: {
                  type: 'string',
                  enum: ['naming', 'authentication', 'error-handling', 'testing', 'general'],
                  description: 'Specific topic for best practices',
                  default: 'general',
                },
              },
            },
          },
        ],
      };
    });

    // Handle tool calls
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        switch (name) {
          case 'search_utcp_docs':
            return await this.searchDocs(args as any);

          case 'validate_utcp_manual':
            return await this.validateManual(args as any);

          case 'generate_utcp_manual':
            return await this.generateManual(args as any);

          case 'convert_openapi_to_utcp':
            return await this.convertOpenApi(args as any);

          case 'get_utcp_examples':
            return await this.getExamples(args as any);

          case 'get_best_practices':
            return await this.getBestPractices(args as any);

          default:
            throw new Error(`Unknown tool: ${name}`);
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        return {
          content: [
            {
              type: 'text',
              text: `Error: ${errorMessage}`,
            },
          ],
          isError: true,
        };
      }
    });

    // List available resources
    this.server.setRequestHandler(ListResourcesRequestSchema, async () => {
      return {
        resources: [
          {
            uri: 'utcp://docs/full',
            name: 'Complete UTCP Documentation',
            mimeType: 'text/markdown',
            description: 'Full UTCP specification and documentation',
          },
          {
            uri: 'utcp://docs/introduction',
            name: 'UTCP Introduction',
            mimeType: 'text/markdown',
            description: 'Introduction to UTCP',
          },
          {
            uri: 'utcp://docs/protocols',
            name: 'UTCP Protocols',
            mimeType: 'text/markdown',
            description: 'All UTCP protocol documentation',
          },
          {
            uri: 'utcp://docs/security',
            name: 'Security Best Practices',
            mimeType: 'text/markdown',
            description: 'Security considerations for UTCP implementations',
          },
          {
            uri: 'utcp://examples/weather',
            name: 'Weather API Example',
            mimeType: 'application/json',
            description: 'Example UTCP manual for weather API with authentication',
          },
          {
            uri: 'utcp://examples/github',
            name: 'GitHub API Example',
            mimeType: 'application/json',
            description: 'Example UTCP manual for GitHub API with OAuth',
          },
          {
            uri: 'utcp://examples/database',
            name: 'Database Example',
            mimeType: 'application/json',
            description: 'Example UTCP manual for database queries via MCP',
          },
          {
            uri: 'utcp://examples/cli-tool',
            name: 'CLI Tool Example',
            mimeType: 'application/json',
            description: 'Example UTCP manual for command-line tool integration',
          },
          {
            uri: 'utcp://schema/manual',
            name: 'UTCP Manual JSON Schema',
            mimeType: 'application/json',
            description: 'JSON Schema for UTCP manual validation',
          },
          {
            uri: 'utcp://best-practices/naming',
            name: 'Naming Conventions',
            mimeType: 'text/markdown',
            description: 'Best practices for naming tools and parameters',
          },
          {
            uri: 'utcp://best-practices/authentication',
            name: 'Authentication Practices',
            mimeType: 'text/markdown',
            description: 'Best practices for implementing authentication',
          },
          {
            uri: 'utcp://best-practices/error-handling',
            name: 'Error Handling Practices',
            mimeType: 'text/markdown',
            description: 'Best practices for error handling',
          },
          {
            uri: 'utcp://best-practices/testing',
            name: 'Testing Practices',
            mimeType: 'text/markdown',
            description: 'Best practices for testing UTCP tools',
          },
          {
            uri: 'utcp://best-practices/general',
            name: 'General Best Practices',
            mimeType: 'text/markdown',
            description: 'General guidelines for UTCP implementation',
          },
        ],
      };
    });

    // Read resources
    this.server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
      const uri = request.params.uri;
      return await this.readResource(uri);
    });
  }

  private async searchDocs(args: { query: string; section?: string; limit?: number; excerpt_length?: number }) {
    const section = args.section === 'all' ? undefined : args.section;
    
    // Validate and clamp excerpt_length
    let excerptLength = args.excerpt_length || 700;
    excerptLength = Math.max(200, Math.min(2000, excerptLength)); // Clamp between 200-2000
    
    const results = this.docService.search(args.query, section, args.limit || 5, excerptLength);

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

  private async validateManual(args: { manual: any }) {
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

  private async generateManual(args: any) {
    const manual = this.generator.generateManual(args);

    return {
      content: [
        {
          type: 'text',
          text: `# Generated UTCP Manual\n\n\`\`\`json\n${JSON.stringify(manual, null, 2)}\n\`\`\``,
        },
      ],
    };
  }

  private async convertOpenApi(args: { openapi_spec: any }) {
    // Validate OpenAPI spec
    const validation = this.converter.validateOpenApiSpec(args.openapi_spec);
    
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

    const utcpManual = this.converter.convertToUtcp(args.openapi_spec);

    return {
      content: [
        {
          type: 'text',
          text: `# Converted UTCP Manual\n\nSuccessfully converted "${args.openapi_spec.info?.title || 'API'}" to UTCP format.\n\n**Tools generated:** ${utcpManual.tools.length}\n\n\`\`\`json\n${JSON.stringify(utcpManual, null, 2)}\n\`\`\``,
        },
      ],
    };
  }

  private async getExamples(args: { use_case: 'weather' | 'github' | 'database' | 'cli-tool' }) {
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

  private async getBestPractices(args: { topic?: string }) {
    const topic = args.topic || 'general';
    const practices = this.getBestPracticesContent(topic);

    return {
      content: [
        {
          type: 'text',
          text: practices,
        },
      ],
    };
  }

  private getBestPracticesContent(topic: string): string {
    const practices: Record<string, string> = {
      naming: `# UTCP Best Practices: Naming Conventions

## Tool Names
- Use **snake_case** (lowercase with underscores)
- Be descriptive: \`get_user_profile\` not \`gup\`
- Include action verb: \`create_\`, \`get_\`, \`update_\`, \`delete_\`
- Avoid abbreviations unless universally understood

## Examples
✅ Good: \`get_current_weather\`, \`create_user_account\`, \`list_repositories\`
❌ Bad: \`GetWeather\`, \`usr_create\`, \`repos\`

## Parameter Names
- Use clear, descriptive names
- Match common API conventions
- Include units when relevant: \`timeout_seconds\`, \`max_results\`
`,
      authentication: `# UTCP Best Practices: Authentication

## API Key Authentication
- Use environment variables: \`\${API_KEY}\`
- Never hardcode credentials
- Specify correct location (header vs query)

## Bearer Tokens
- Prefer bearer tokens for OAuth/JWT
- Include token prefix if required by API

## Best Practices
1. Document authentication requirements clearly
2. Use descriptive variable names
3. Test with actual credentials in .env file
4. Consider token refresh mechanisms for OAuth2
`,
      'error-handling': `# UTCP Best Practices: Error Handling

## Design Principles
1. Provide clear error messages in tool descriptions
2. Document expected HTTP status codes
3. Include error response schemas in outputs
4. Consider retry strategies for transient failures

## Implementation Tips
- Validate inputs before API calls
- Handle network timeouts gracefully
- Log errors for debugging
- Return structured error information
`,
      testing: `# UTCP Best Practices: Testing

## Validation
1. Always validate manuals with \`validate_utcp_manual\`
2. Test with real API endpoints
3. Verify authentication works
4. Check all parameter combinations

## Testing Checklist
- [ ] JSON schema validation passes
- [ ] All required fields present
- [ ] Tool names follow conventions
- [ ] URLs are valid and accessible
- [ ] Authentication credentials work
- [ ] Parameters have descriptions
- [ ] Response formats documented
`,
      general: `# UTCP Best Practices: General Guidelines

## Documentation Quality
- Write clear, detailed tool descriptions
- Include usage examples
- Document all parameters thoroughly
- Specify expected outputs

## Protocol Selection
- **HTTP**: REST APIs, webhooks
- **CLI**: Command-line tools, shell scripts
- **MCP**: Model Context Protocol servers
- **SSE**: Real-time event streams
- **Streamable HTTP**: Long-running requests

## Manual Organization
1. Group related tools together
2. Use consistent naming patterns
3. Include metadata (version, provider)
4. Document rate limits if applicable

## Security
- Use environment variables for secrets
- Never commit credentials
- Validate all inputs
- Consider API rate limits
`,
    };

    return practices[topic] || practices.general;
  }

  private async readResource(uri: string) {
    if (uri === 'utcp://docs/full') {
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

    if (uri === 'utcp://schema/manual') {
      const { readFileSync } = await import('fs');
      const { fileURLToPath } = await import('url');
      const { dirname, join } = await import('path');
      
      const __filename = fileURLToPath(import.meta.url);
      const __dirname = dirname(__filename);
      const schemaPath = join(__dirname, 'schemas/utcp-manual.schema.json');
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

    if (uri.startsWith('utcp://examples/')) {
      const useCase = uri.replace('utcp://examples/', '') as any;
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

    if (uri.startsWith('utcp://best-practices/')) {
      const topic = uri.replace('utcp://best-practices/', '');
      const practices = this.getBestPracticesContent(topic);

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

    if (uri.startsWith('utcp://docs/')) {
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
    }

    throw new Error(`Unknown resource URI: ${uri}`);
  }

  async run() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error('UTCP Documentation MCP Server running on stdio');
  }
}

