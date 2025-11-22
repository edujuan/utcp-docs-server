/**
 * UTCP Manual Generator
 * Generates UTCP manual templates and examples
 */

import { 
  UtcpManual, 
  UtcpTool,
  HttpCallTemplate,
  CliCallTemplate,
  McpCallTemplate,
  ApiKeyAuth 
} from '../types/utcp.js';

export interface GenerateManualOptions {
  toolName: string;
  description: string;
  protocol: 'http' | 'cli' | 'mcp' | 'sse' | 'streamable_http';
  endpoint?: string;
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  parameters?: Record<string, ParameterDefinition>;
  includeAuth?: boolean;
  authType?: 'api_key' | 'bearer' | 'basic' | 'oauth2';
}

export interface ParameterDefinition {
  type: 'string' | 'number' | 'integer' | 'boolean' | 'array' | 'object';
  description: string;
  required?: boolean;
  default?: any;
  enum?: any[];
}

export class UtcpGenerator {
  generateManual(options: GenerateManualOptions): UtcpManual {
    const tool = this.generateTool(options);
    
    const manual: UtcpManual = {
      manual_version: '1.0.0',
      utcp_version: '1.0.1',
      tools: [tool],
    };

    if (options.includeAuth) {
      manual.auth = this.generateAuth(options.authType || 'api_key');
    }

    return manual;
  }

  private generateTool(options: GenerateManualOptions): UtcpTool {
    const properties: Record<string, any> = {};
    const required: string[] = [];

    if (options.parameters) {
      Object.entries(options.parameters).forEach(([name, def]) => {
        properties[name] = {
          type: def.type,
          description: def.description,
          ...(def.enum && { enum: def.enum }),
          ...(def.default !== undefined && { default: def.default }),
        };

        if (def.required) {
          required.push(name);
        }
      });
    }

    return {
      name: options.toolName,
      description: options.description,
      inputs: {
        type: 'object',
        properties,
        ...(required.length > 0 && { required }),
      },
      tool_call_template: this.generateCallTemplate(options),
    };
  }

  private generateCallTemplate(options: GenerateManualOptions): any {
    switch (options.protocol) {
      case 'http':
        return {
          call_template_type: 'http',
          url: options.endpoint || 'https://api.example.com/v1/endpoint',
          http_method: options.method || 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
          ...(options.method !== 'GET' && {
            body_template: '${inputs}',
          }),
        } as HttpCallTemplate;

      case 'streamable_http':
        return {
          call_template_type: 'streamable_http',
          url: options.endpoint || 'https://api.example.com/v1/stream',
          http_method: options.method || 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
        };

      case 'sse':
        return {
          call_template_type: 'sse',
          url: options.endpoint || 'https://api.example.com/v1/events',
          http_method: 'GET',
          headers: {
            'Accept': 'text/event-stream',
          },
        };

      case 'cli':
        return {
          call_template_type: 'cli',
          command: options.toolName,
          args: ['${inputs}'],
        } as CliCallTemplate;

      case 'mcp':
        return {
          call_template_type: 'mcp',
          server_url: options.endpoint || 'http://localhost:3000',
          tool_name: options.toolName,
        } as McpCallTemplate;

      default:
        throw new Error(`Unknown protocol: ${options.protocol}`);
    }
  }

  private generateAuth(authType: string): any {
    switch (authType) {
      case 'api_key':
        return {
          auth_type: 'api_key',
          api_key: '${API_KEY}',
          var_name: 'X-API-Key',
          location: 'header',
        } as ApiKeyAuth;

      case 'bearer':
        return {
          auth_type: 'bearer',
          token: '${BEARER_TOKEN}',
        };

      case 'basic':
        return {
          auth_type: 'basic',
          username: '${USERNAME}',
          password: '${PASSWORD}',
        };

      case 'oauth2':
        return {
          auth_type: 'oauth2',
          client_id: '${CLIENT_ID}',
          client_secret: '${CLIENT_SECRET}',
          token_url: 'https://oauth.example.com/token',
          scopes: ['read', 'write'],
        };

      default:
        throw new Error(`Unknown auth type: ${authType}`);
    }
  }

  generateExampleManual(useCase: 'weather' | 'github' | 'database' | 'cli-tool'): UtcpManual {
    const examples = {
      weather: this.generateWeatherExample(),
      github: this.generateGithubExample(),
      database: this.generateDatabaseExample(),
      'cli-tool': this.generateCliExample(),
    };

    return examples[useCase];
  }

  private generateWeatherExample(): UtcpManual {
    return {
      manual_version: '1.0.0',
      utcp_version: '1.0.1',
      tools: [{
        name: 'get_current_weather',
        description: 'Get the current weather for a specific location',
        inputs: {
          type: 'object',
          properties: {
            location: {
              type: 'string',
              description: 'City name, state code (US only), and country code divided by comma. Use ISO 3166 country codes.',
            },
            units: {
              type: 'string',
              description: 'Units of measurement',
              enum: ['metric', 'imperial', 'standard'],
              default: 'metric',
            },
          },
          required: ['location'],
        },
        tool_call_template: {
          call_template_type: 'http',
          url: 'https://api.openweathermap.org/data/2.5/weather',
          http_method: 'GET',
          query_params: {
            q: '${location}',
            units: '${units}',
            appid: '${WEATHER_API_KEY}',
          },
        },
      }],
      auth: {
        auth_type: 'api_key',
        api_key: '${WEATHER_API_KEY}',
        var_name: 'appid',
        location: 'query',
      },
      metadata: {
        provider: 'OpenWeatherMap',
        version: '2.5',
      },
    };
  }

  private generateGithubExample(): UtcpManual {
    return {
      manual_version: '1.0.0',
      utcp_version: '1.0.1',
      tools: [
        {
          name: 'get_user_repos',
          description: 'List repositories for a specified user',
          inputs: {
            type: 'object',
            properties: {
              username: {
                type: 'string',
                description: 'GitHub username',
              },
              sort: {
                type: 'string',
                description: 'Sort repositories by created, updated, pushed, or full_name',
                enum: ['created', 'updated', 'pushed', 'full_name'],
                default: 'created',
              },
              per_page: {
                type: 'integer',
                description: 'Results per page (max 100)',
                default: 30,
              },
            },
            required: ['username'],
          },
          tool_call_template: {
            call_template_type: 'http',
            url: 'https://api.github.com/users/${username}/repos',
            http_method: 'GET',
            headers: {
              'Accept': 'application/vnd.github+json',
              'Authorization': 'Bearer ${GITHUB_TOKEN}',
              'X-GitHub-Api-Version': '2022-11-28',
            },
            query_params: {
              sort: '${sort}',
              per_page: '${per_page}',
            },
          },
        },
        {
          name: 'create_issue',
          description: 'Create a new issue in a repository',
          inputs: {
            type: 'object',
            properties: {
              owner: {
                type: 'string',
                description: 'Repository owner',
              },
              repo: {
                type: 'string',
                description: 'Repository name',
              },
              title: {
                type: 'string',
                description: 'Issue title',
              },
              body: {
                type: 'string',
                description: 'Issue description',
              },
              labels: {
                type: 'array',
                description: 'Labels to associate with the issue',
                items: {
                  type: 'string',
                },
              },
            },
            required: ['owner', 'repo', 'title'],
          },
          tool_call_template: {
            call_template_type: 'http',
            url: 'https://api.github.com/repos/${owner}/${repo}/issues',
            http_method: 'POST',
            headers: {
              'Accept': 'application/vnd.github+json',
              'Authorization': 'Bearer ${GITHUB_TOKEN}',
              'X-GitHub-Api-Version': '2022-11-28',
              'Content-Type': 'application/json',
            },
            body_template: JSON.stringify({
              title: '${title}',
              body: '${body}',
              labels: '${labels}',
            }),
          },
        },
      ],
      auth: {
        auth_type: 'bearer',
        token: '${GITHUB_TOKEN}',
      },
      metadata: {
        provider: 'GitHub',
        api_version: '2022-11-28',
      },
    };
  }

  private generateDatabaseExample(): UtcpManual {
    return {
      manual_version: '1.0.0',
      utcp_version: '1.0.1',
      tools: [{
        name: 'execute_query',
        description: 'Execute a SQL query against the database',
        inputs: {
          type: 'object',
          properties: {
            query: {
              type: 'string',
              description: 'SQL query to execute',
            },
            database: {
              type: 'string',
              description: 'Database name',
              default: 'main',
            },
          },
          required: ['query'],
        },
        tool_call_template: {
          call_template_type: 'mcp',
          server_url: 'sqlite://./data/app.db',
          tool_name: 'query',
        },
      }],
    };
  }

  private generateCliExample(): UtcpManual {
    return {
      manual_version: '1.0.0',
      utcp_version: '1.0.1',
      tools: [{
        name: 'git_status',
        description: 'Show the working tree status',
        inputs: {
          type: 'object',
          properties: {
            path: {
              type: 'string',
              description: 'Repository path',
              default: '.',
            },
            short: {
              type: 'boolean',
              description: 'Give output in short format',
              default: false,
            },
          },
        },
        tool_call_template: {
          call_template_type: 'cli',
          command: 'git',
          args: ['status', '${short ? "--short" : ""}'],
          cwd: '${path}',
        },
      }],
    };
  }

  generateRestApiTemplate(
    apiName: string,
    baseUrl: string,
    endpoints: Array<{ path: string; method: string; description: string }>
  ): UtcpManual {
    const tools = endpoints.map(endpoint => ({
      name: this.generateToolName(endpoint.method, endpoint.path),
      description: endpoint.description,
      inputs: {
        type: 'object' as const,
        properties: this.extractPathParams(endpoint.path),
        required: this.getRequiredParams(endpoint.path),
      },
      tool_call_template: {
        call_template_type: 'http' as const,
        url: `${baseUrl}${endpoint.path}`,
        http_method: endpoint.method.toUpperCase() as any,
        headers: {
          'Content-Type': 'application/json',
        },
      },
    }));

    return {
      manual_version: '1.0.0',
      utcp_version: '1.0.1',
      tools,
      metadata: {
        api_name: apiName,
        base_url: baseUrl,
      },
    };
  }

  private generateToolName(method: string, path: string): string {
    const cleanPath = path
      .replace(/\{|\}/g, '')
      .replace(/\//g, '_')
      .replace(/[^a-zA-Z0-9_]/g, '')
      .toLowerCase();
    return `${method.toLowerCase()}${cleanPath}`;
  }

  private extractPathParams(path: string): Record<string, any> {
    const params: Record<string, any> = {};
    const matches = path.match(/\{([^}]+)\}/g);
    
    if (matches) {
      matches.forEach(match => {
        const paramName = match.slice(1, -1);
        params[paramName] = {
          type: 'string',
          description: `Path parameter: ${paramName}`,
        };
      });
    }

    return params;
  }

  private getRequiredParams(path: string): string[] {
    const matches = path.match(/\{([^}]+)\}/g);
    return matches ? matches.map(m => m.slice(1, -1)) : [];
  }
}

