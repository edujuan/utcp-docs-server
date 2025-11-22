/**
 * OpenAPI to UTCP Converter
 * Converts OpenAPI 3.0 specifications to UTCP manuals
 */

import { UtcpManual, UtcpTool, HttpCallTemplate } from '../types/utcp.js';

interface OpenApiSpec {
  openapi: string;
  info: {
    title: string;
    version: string;
    description?: string;
  };
  servers?: Array<{
    url: string;
    description?: string;
  }>;
  paths: Record<string, Record<string, OpenApiOperation>>;
  components?: {
    securitySchemes?: Record<string, any>;
    schemas?: Record<string, any>;
  };
  security?: Array<Record<string, string[]>>;
}

interface OpenApiOperation {
  operationId?: string;
  summary?: string;
  description?: string;
  parameters?: Array<{
    name: string;
    in: 'query' | 'header' | 'path' | 'cookie';
    description?: string;
    required?: boolean;
    schema?: any;
  }>;
  requestBody?: {
    content: Record<string, { schema: any }>;
    required?: boolean;
  };
  responses?: Record<string, any>;
  security?: Array<Record<string, string[]>>;
}

export class OpenApiConverter {
  convertToUtcp(openApiSpec: OpenApiSpec, options?: ConversionOptions): UtcpManual {
    const tools: UtcpTool[] = [];
    const baseUrl = this.getBaseUrl(openApiSpec);

    // Convert each path and method to a tool
    for (const [path, methods] of Object.entries(openApiSpec.paths)) {
      for (const [method, operation] of Object.entries(methods)) {
        if (this.isHttpMethod(method)) {
          const tool = this.convertOperationToTool(
            path,
            method.toUpperCase(),
            operation,
            baseUrl,
            options
          );
          tools.push(tool);
        }
      }
    }

    const manual: UtcpManual = {
      manual_version: '1.0.0',
      utcp_version: '1.0.1',
      tools,
      metadata: {
        converted_from: 'openapi',
        original_title: openApiSpec.info.title,
        original_version: openApiSpec.info.version,
        original_description: openApiSpec.info.description,
        conversion_date: new Date().toISOString(),
      },
    };

    // Add authentication if present
    const auth = this.convertAuth(openApiSpec);
    if (auth) {
      manual.auth = auth;
    }

    return manual;
  }

  private getBaseUrl(spec: OpenApiSpec): string {
    if (spec.servers && spec.servers.length > 0) {
      return spec.servers[0].url;
    }
    return '';
  }

  private isHttpMethod(method: string): boolean {
    return ['get', 'post', 'put', 'delete', 'patch'].includes(method.toLowerCase());
  }

  private convertOperationToTool(
    path: string,
    method: string,
    operation: OpenApiOperation,
    baseUrl: string,
    options?: ConversionOptions
  ): UtcpTool {
    const toolName = this.generateToolName(operation, path, method);
    const description = operation.summary || operation.description || `${method} ${path}`;

    // Combine parameters and request body into inputs
    const inputs = this.generateInputSchema(operation);

    // Generate call template
    const callTemplate = this.generateCallTemplate(
      path,
      method,
      operation,
      baseUrl
    );

    return {
      name: toolName,
      description,
      inputs,
      tool_call_template: callTemplate,
      ...(operation.operationId && {
        tags: [operation.operationId],
      }),
    };
  }

  private generateToolName(operation: OpenApiOperation, path: string, method: string): string {
    // Use operationId if available
    if (operation.operationId) {
      // Convert to snake_case
      return operation.operationId
        .replace(/([a-z])([A-Z])/g, '$1_$2')
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, '_');
    }

    // Generate from method and path
    const cleanPath = path
      .replace(/\{|\}/g, '')
      .replace(/\//g, '_')
      .replace(/[^a-zA-Z0-9_]/g, '')
      .replace(/^_+|_+$/g, '')
      .toLowerCase();

    return `${method.toLowerCase()}_${cleanPath}`;
  }

  private generateInputSchema(operation: OpenApiOperation): any {
    const properties: Record<string, any> = {};
    const required: string[] = [];

    // Add parameters (query, path, header)
    if (operation.parameters) {
      for (const param of operation.parameters) {
        if (param.in === 'query' || param.in === 'path') {
          properties[param.name] = {
            type: param.schema?.type || 'string',
            description: param.description || `${param.in} parameter: ${param.name}`,
            ...(param.schema?.enum && { enum: param.schema.enum }),
            ...(param.schema?.default && { default: param.schema.default }),
          };

          if (param.required) {
            required.push(param.name);
          }
        }
      }
    }

    // Add request body properties
    if (operation.requestBody) {
      const content = operation.requestBody.content['application/json'];
      if (content?.schema) {
        const schema = content.schema;
        
        if (schema.properties) {
          Object.entries(schema.properties).forEach(([key, value]: [string, any]) => {
            properties[key] = this.convertSchemaProperty(value);
          });
        }

        if (schema.required && Array.isArray(schema.required)) {
          required.push(...schema.required);
        }
      }
    }

    return {
      type: 'object',
      properties,
      ...(required.length > 0 && { required }),
    };
  }

  private convertSchemaProperty(schema: any): any {
    const prop: any = {
      type: schema.type || 'string',
    };

    if (schema.description) prop.description = schema.description;
    if (schema.enum) prop.enum = schema.enum;
    if (schema.default !== undefined) prop.default = schema.default;
    if (schema.format) prop.format = schema.format;

    if (schema.type === 'array' && schema.items) {
      prop.items = this.convertSchemaProperty(schema.items);
    }

    if (schema.type === 'object' && schema.properties) {
      prop.properties = {};
      Object.entries(schema.properties).forEach(([key, value]) => {
        prop.properties[key] = this.convertSchemaProperty(value);
      });
    }

    return prop;
  }

  private generateCallTemplate(
    path: string,
    method: string,
    operation: OpenApiOperation,
    baseUrl: string
  ): HttpCallTemplate {
    // Convert {param} to ${param} for UTCP
    const utcpPath = path.replace(/\{([^}]+)\}/g, '${$1}');
    const url = `${baseUrl}${utcpPath}`;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };

    // Add header parameters
    if (operation.parameters) {
      for (const param of operation.parameters) {
        if (param.in === 'header') {
          headers[param.name] = `\${${param.name}}`;
        }
      }
    }

    const template: HttpCallTemplate = {
      call_template_type: 'http',
      url,
      http_method: method as any,
      headers,
    };

    // Add query parameters
    const queryParams = operation.parameters?.filter(p => p.in === 'query');
    if (queryParams && queryParams.length > 0) {
      template.query_params = {};
      for (const param of queryParams) {
        template.query_params[param.name] = `\${${param.name}}`;
      }
    }

    // Add body template for POST/PUT/PATCH
    if (['POST', 'PUT', 'PATCH'].includes(method) && operation.requestBody) {
      template.body_template = '${inputs}';
    }

    return template;
  }

  private convertAuth(spec: OpenApiSpec): any {
    // Check for global security
    if (!spec.security || spec.security.length === 0) {
      return null;
    }

    // Get first security scheme
    const securityName = Object.keys(spec.security[0])[0];
    if (!securityName || !spec.components?.securitySchemes) {
      return null;
    }

    const securityScheme = spec.components.securitySchemes[securityName];
    if (!securityScheme) {
      return null;
    }

    switch (securityScheme.type) {
      case 'apiKey':
        return {
          auth_type: 'api_key',
          api_key: '${API_KEY}',
          var_name: securityScheme.name,
          location: securityScheme.in === 'header' ? 'header' : 'query',
        };

      case 'http':
        if (securityScheme.scheme === 'bearer') {
          return {
            auth_type: 'bearer',
            token: '${BEARER_TOKEN}',
          };
        } else if (securityScheme.scheme === 'basic') {
          return {
            auth_type: 'basic',
            username: '${USERNAME}',
            password: '${PASSWORD}',
          };
        }
        break;

      case 'oauth2':
        const flows = securityScheme.flows;
        const flow = flows?.clientCredentials || flows?.authorizationCode;
        
        if (flow) {
          return {
            auth_type: 'oauth2',
            client_id: '${CLIENT_ID}',
            client_secret: '${CLIENT_SECRET}',
            token_url: flow.tokenUrl,
            scopes: Object.keys(flow.scopes || {}),
          };
        }
        break;
    }

    return null;
  }

  convertFromJson(openApiJson: string): UtcpManual {
    const spec = JSON.parse(openApiJson);
    return this.convertToUtcp(spec);
  }

  validateOpenApiSpec(spec: any): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!spec.openapi) {
      errors.push('Missing required field: openapi');
    } else if (!spec.openapi.startsWith('3.')) {
      errors.push('Only OpenAPI 3.x is supported');
    }

    if (!spec.info) {
      errors.push('Missing required field: info');
    } else {
      if (!spec.info.title) errors.push('Missing required field: info.title');
      if (!spec.info.version) errors.push('Missing required field: info.version');
    }

    if (!spec.paths || Object.keys(spec.paths).length === 0) {
      errors.push('No paths defined in specification');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }
}

interface ConversionOptions {
  includeAllEndpoints?: boolean;
  filterTags?: string[];
  baseUrl?: string;
}

