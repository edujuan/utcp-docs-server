/**
 * UTCP Manual TypeScript Types
 * Based on UTCP v1.0.1 specification
 */

export interface UtcpManual {
  manual_version: string;
  utcp_version: string;
  tools: UtcpTool[];
  auth?: Auth;
  metadata?: Record<string, any>;
}

export interface UtcpTool {
  name: string;
  description: string;
  inputs: InputSchema;
  tool_call_template: CallTemplate;
  output?: OutputSchema;
  tags?: string[];
}

export interface InputSchema {
  type: "object";
  properties: Record<string, PropertySchema>;
  required?: string[];
  additionalProperties?: boolean;
}

export interface PropertySchema {
  type: string;
  description?: string;
  enum?: any[];
  default?: any;
  format?: string;
  items?: PropertySchema;
  properties?: Record<string, PropertySchema>;
}

export interface OutputSchema {
  type: string;
  properties?: Record<string, PropertySchema>;
  description?: string;
}

export type CallTemplate = 
  | HttpCallTemplate 
  | CliCallTemplate 
  | McpCallTemplate 
  | TextCallTemplate
  | SseCallTemplate
  | StreamableHttpCallTemplate;

export interface HttpCallTemplate {
  call_template_type: "http";
  url: string;
  http_method: "GET" | "POST" | "PUT" | "DELETE" | "PATCH";
  headers?: Record<string, string>;
  query_params?: Record<string, string>;
  body?: any;
  body_template?: string;
}

export interface SseCallTemplate {
  call_template_type: "sse";
  url: string;
  http_method?: "GET" | "POST";
  headers?: Record<string, string>;
  query_params?: Record<string, string>;
}

export interface StreamableHttpCallTemplate {
  call_template_type: "streamable_http";
  url: string;
  http_method: "GET" | "POST" | "PUT" | "DELETE" | "PATCH";
  headers?: Record<string, string>;
  query_params?: Record<string, string>;
  body?: any;
}

export interface CliCallTemplate {
  call_template_type: "cli";
  command: string;
  args?: string[];
  env?: Record<string, string>;
  cwd?: string;
}

export interface McpCallTemplate {
  call_template_type: "mcp";
  server_url: string;
  tool_name: string;
}

export interface TextCallTemplate {
  call_template_type: "text";
  template: string;
}

export type Auth = ApiKeyAuth | BasicAuth | OAuth2Auth | BearerAuth;

export interface ApiKeyAuth {
  auth_type: "api_key";
  api_key: string;
  var_name: string;
  location: "query" | "header";
}

export interface BasicAuth {
  auth_type: "basic";
  username: string;
  password: string;
}

export interface OAuth2Auth {
  auth_type: "oauth2";
  client_id: string;
  client_secret: string;
  token_url: string;
  scopes?: string[];
}

export interface BearerAuth {
  auth_type: "bearer";
  token: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
}

export interface ValidationError {
  path: string;
  message: string;
  severity: "error" | "warning";
}

export interface SearchResult {
  title: string;
  section: string;
  content: string;
  excerpt: string;
  relevance: number;
  path: string;
}

export interface DocSection {
  title: string;
  content: string;
  subsections?: DocSection[];
}

