/**
 * Handler Input Types
 * Proper TypeScript types for MCP tool handlers
 */

import type { ParameterDefinition } from '../services/generator.js';

export interface SearchDocsArgs {
  query: string;
  section?: 'introduction' | 'protocols' | 'guides' | 'api' | 'all';
  limit?: number;
  excerpt_length?: number;
}

export interface ValidateManualArgs {
  manual: unknown; // Will be validated at runtime
}

export interface GenerateManualArgs {
  tool_name: string;
  description: string;
  protocol: 'http' | 'cli' | 'mcp' | 'sse' | 'streamable_http';
  endpoint?: string;
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  parameters?: Record<string, ParameterDefinition>;
  include_auth?: boolean;
}

export type { ParameterDefinition };

export interface ConvertOpenApiArgs {
  openapi_spec: OpenApiSpec;
}

// OpenAPI types that match converter expectations
export interface OpenApiSpec {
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
    schemas?: Record<string, any>;
    securitySchemes?: Record<string, OpenApiSecurityScheme>;
  };
  security?: Array<Record<string, string[]>>;
}

export interface OpenApiOperation {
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
    description?: string;
    required?: boolean;
    content: Record<string, {
      schema?: any;
    }>;
  };
  responses?: Record<string, {
    description: string;
    content?: Record<string, {
      schema?: any;
    }>;
  }>;
  security?: Array<Record<string, string[]>>;
  tags?: string[];
}

export interface OpenApiSecurityScheme {
  type: 'apiKey' | 'http' | 'oauth2' | 'openIdConnect';
  name?: string;
  in?: 'query' | 'header' | 'cookie';
  scheme?: string;
  bearerFormat?: string;
  flows?: {
    implicit?: OpenApiOAuthFlow;
    password?: OpenApiOAuthFlow;
    clientCredentials?: OpenApiOAuthFlow;
    authorizationCode?: OpenApiOAuthFlow;
  };
}

export interface OpenApiOAuthFlow {
  authorizationUrl?: string;
  tokenUrl?: string;
  refreshUrl?: string;
  scopes?: Record<string, string>;
}

export interface GetExamplesArgs {
  use_case: 'weather' | 'github' | 'database' | 'cli-tool';
}

export interface GetBestPracticesArgs {
  topic?: 'naming' | 'authentication' | 'error-handling' | 'testing' | 'general';
}

export interface AskExpertArgs {
  question: string;
  conversation_history?: Array<{
    role: 'user' | 'assistant';
    content: string;
  }>;
  performance_mode?: 'fast' | 'balanced' | 'accurate';
}

export interface SemanticSearchArgs {
  query: string;
  limit?: number;
  excerpt_length?: number;
  section?: 'introduction' | 'protocols' | 'guides' | 'api';
  min_relevance?: number;
}

// MCP SDK compatible response types
export interface ToolResponse {
  content: Array<{
    type: 'text';
    text: string;
  }>;
  isError?: boolean;
  [key: string]: unknown; // Allow additional properties for MCP SDK compatibility
}

export interface ResourceResponse {
  contents: Array<{
    uri: string;
    mimeType: string;
    text: string;
  }>;
  [key: string]: unknown; // Allow additional properties for MCP SDK compatibility
}

