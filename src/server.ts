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
import { ToolHandlers } from './handlers/toolHandlers.js';
import { ResourceHandlers } from './handlers/resourceHandlers.js';
import { config } from './config/index.js';
import type {
  SearchDocsArgs,
  ValidateManualArgs,
  GenerateManualArgs,
  ConvertOpenApiArgs,
  GetExamplesArgs,
  GetBestPracticesArgs,
  AskExpertArgs,
  SemanticSearchArgs,
} from './types/handlers.js';

export class UtcpDocumentationServer {
  private server: Server;
  private docService: DocumentationService;
  private toolHandlers: ToolHandlers;
  private resourceHandlers: ResourceHandlers;

  constructor() {
    this.server = new Server(
      {
        name: config.server.name,
        version: config.server.version,
      },
      {
        capabilities: {
          tools: {},
          resources: {},
        },
      }
    );

    // Initialize services
    this.docService = new DocumentationService(config.docs.path);
    const validator = new UtcpValidator();
    const generator = new UtcpGenerator();
    const converter = new OpenApiConverter();

    // Initialize handlers
    this.toolHandlers = new ToolHandlers(this.docService, validator, generator, converter);
    this.resourceHandlers = new ResourceHandlers(this.docService, generator);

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
          {
            name: 'ask_utcp_expert',
            description: 'Ask a UTCP expert agent (powered by OpenAI) any question about UTCP. The agent has deep knowledge of the entire UTCP specification and will provide detailed, accurate answers with examples and relevant documentation.',
            inputSchema: {
              type: 'object',
              properties: {
                question: {
                  type: 'string',
                  description: 'Your question about UTCP in natural language (e.g., "How do I authenticate with bearer tokens?", "What is body_template used for?", "Show me an example of SSE protocol")',
                },
                performance_mode: {
                  type: 'string',
                  enum: ['fast', 'balanced', 'accurate'],
                  description: 'Performance mode: "fast" (5 RAG results, 800 char excerpts, ~2-3s), "balanced" (7 results, 1200 chars, ~3-5s), "accurate" (10 results, 2000 chars, ~5-8s, default)',
                  default: 'accurate',
                },
              },
              required: ['question'],
            },
          },
          {
            name: 'semantic_search_docs',
            description: 'Advanced semantic search using RAG (Retrieval-Augmented Generation) over UTCP documentation. Provides enhanced relevance scoring, query expansion, and detailed match reasons. Use this for more sophisticated searches than the basic search_utcp_docs tool.',
            inputSchema: {
              type: 'object',
              properties: {
                query: {
                  type: 'string',
                  description: 'Search query - can be natural language or keywords',
                },
                limit: {
                  type: 'number',
                  description: 'Maximum number of results to return (default: 10)',
                  default: 10,
                },
                excerpt_length: {
                  type: 'number',
                  description: 'Length of excerpt in characters (default: 2000)',
                  default: 2000,
                },
                section: {
                  type: 'string',
                  enum: ['introduction', 'protocols', 'guides', 'api'],
                  description: 'Optional: Limit search to specific documentation section',
                },
                min_relevance: {
                  type: 'number',
                  description: 'Minimum semantic relevance score (0-100+, default: 0)',
                  default: 0,
                },
              },
              required: ['query'],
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
            return await this.toolHandlers.searchDocs(args as unknown as SearchDocsArgs);

          case 'validate_utcp_manual':
            return await this.toolHandlers.validateManual(args as unknown as ValidateManualArgs);

          case 'generate_utcp_manual':
            return await this.toolHandlers.generateManual(args as unknown as GenerateManualArgs);

          case 'convert_openapi_to_utcp':
            return await this.toolHandlers.convertOpenApi(args as unknown as ConvertOpenApiArgs);

          case 'get_utcp_examples':
            return await this.toolHandlers.getExamples(args as unknown as GetExamplesArgs);

          case 'get_best_practices':
            return await this.toolHandlers.getBestPractices(args as unknown as GetBestPracticesArgs);

          case 'ask_utcp_expert':
            return await this.toolHandlers.askExpert(args as unknown as AskExpertArgs);

          case 'semantic_search_docs':
            return await this.toolHandlers.semanticSearch(args as unknown as SemanticSearchArgs);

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
      return await this.resourceHandlers.readResource(uri);
    });
  }


  async run() {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error('UTCP Documentation MCP Server running on stdio');
  }
}

