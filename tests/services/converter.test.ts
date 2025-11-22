/**
 * Tests for OpenAPI Converter
 */

import { describe, it, expect } from 'vitest';
import { OpenApiConverter } from '../../src/services/converter.js';

describe('OpenApiConverter', () => {
  const converter = new OpenApiConverter();

  describe('OpenAPI Validation', () => {
    it('should validate correct OpenAPI spec', () => {
      const spec = {
        openapi: '3.0.0',
        info: {
          title: 'Test API',
          version: '1.0.0',
        },
        paths: {
          '/users': {
            get: {
              operationId: 'getUsers',
              summary: 'List users',
            },
          },
        },
      };

      const result = converter.validateOpenApiSpec(spec);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject spec without openapi field', () => {
      const spec = {
        info: { title: 'Test', version: '1.0.0' },
        paths: {},
      };

      const result = converter.validateOpenApiSpec(spec);
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('openapi'))).toBe(true);
    });

    it('should reject non-3.x OpenAPI versions', () => {
      const spec = {
        openapi: '2.0.0',
        info: { title: 'Test', version: '1.0.0' },
        paths: {},
      };

      const result = converter.validateOpenApiSpec(spec);
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.includes('3.x'))).toBe(true);
    });
  });

  describe('Conversion', () => {
    it('should convert simple GET endpoint', () => {
      const openApiSpec = {
        openapi: '3.0.0',
        info: {
          title: 'User API',
          version: '1.0.0',
        },
        servers: [
          {
            url: 'https://api.example.com',
          },
        ],
        paths: {
          '/users': {
            get: {
              operationId: 'getUsers',
              summary: 'Get list of users',
              parameters: [
                {
                  name: 'limit',
                  in: 'query',
                  schema: { type: 'integer' },
                  description: 'Max results',
                },
              ],
            },
          },
        },
      };

      const utcpManual = converter.convertToUtcp(openApiSpec);

      expect(utcpManual.utcp_version).toBe('1.0.1');
      expect(utcpManual.tools).toHaveLength(1);
      expect(utcpManual.tools[0].name).toBe('get_users');
      expect(utcpManual.tools[0].tool_call_template.call_template_type).toBe('http');
      expect(utcpManual.tools[0].tool_call_template.http_method).toBe('GET');
    });

    it('should convert POST endpoint with request body', () => {
      const openApiSpec = {
        openapi: '3.0.0',
        info: { title: 'API', version: '1.0.0' },
        servers: [{ url: 'https://api.example.com' }],
        paths: {
          '/users': {
            post: {
              operationId: 'createUser',
              summary: 'Create user',
              requestBody: {
                required: true,
                content: {
                  'application/json': {
                    schema: {
                      type: 'object',
                      properties: {
                        username: { type: 'string' },
                        email: { type: 'string' },
                      },
                      required: ['username'],
                    },
                  },
                },
              },
            },
          },
        },
      };

      const utcpManual = converter.convertToUtcp(openApiSpec);

      expect(utcpManual.tools[0].tool_call_template.http_method).toBe('POST');
      expect(utcpManual.tools[0].inputs.properties).toHaveProperty('username');
      expect(utcpManual.tools[0].inputs.required).toContain('username');
    });

    it('should convert path parameters to UTCP format', () => {
      const openApiSpec = {
        openapi: '3.0.0',
        info: { title: 'API', version: '1.0.0' },
        servers: [{ url: 'https://api.example.com' }],
        paths: {
          '/users/{userId}/posts/{postId}': {
            get: {
              operationId: 'getUserPost',
              summary: 'Get user post',
              parameters: [
                {
                  name: 'userId',
                  in: 'path',
                  required: true,
                  schema: { type: 'string' },
                },
                {
                  name: 'postId',
                  in: 'path',
                  required: true,
                  schema: { type: 'string' },
                },
              ],
            },
          },
        },
      };

      const utcpManual = converter.convertToUtcp(openApiSpec);

      const tool = utcpManual.tools[0];
      expect(tool.tool_call_template.url).toContain('${userId}');
      expect(tool.tool_call_template.url).toContain('${postId}');
      expect(tool.inputs.properties).toHaveProperty('userId');
      expect(tool.inputs.properties).toHaveProperty('postId');
    });

    it('should convert API key authentication', () => {
      const openApiSpec = {
        openapi: '3.0.0',
        info: { title: 'API', version: '1.0.0' },
        paths: {
          '/data': {
            get: { operationId: 'getData', summary: 'Get data' },
          },
        },
        components: {
          securitySchemes: {
            apiKey: {
              type: 'apiKey',
              in: 'header',
              name: 'X-API-Key',
            },
          },
        },
        security: [{ apiKey: [] }],
      };

      const utcpManual = converter.convertToUtcp(openApiSpec);

      expect(utcpManual.auth).toBeDefined();
      expect(utcpManual.auth?.auth_type).toBe('api_key');
      expect((utcpManual.auth as any).var_name).toBe('X-API-Key');
    });

    it('should convert bearer authentication', () => {
      const openApiSpec = {
        openapi: '3.0.0',
        info: { title: 'API', version: '1.0.0' },
        paths: {
          '/data': {
            get: { operationId: 'getData', summary: 'Get data' },
          },
        },
        components: {
          securitySchemes: {
            bearerAuth: {
              type: 'http',
              scheme: 'bearer',
            },
          },
        },
        security: [{ bearerAuth: [] }],
      };

      const utcpManual = converter.convertToUtcp(openApiSpec);

      expect(utcpManual.auth?.auth_type).toBe('bearer');
    });

    it('should include metadata from original spec', () => {
      const openApiSpec = {
        openapi: '3.0.0',
        info: {
          title: 'My Great API',
          version: '2.1.0',
          description: 'A wonderful API',
        },
        paths: {
          '/test': {
            get: { operationId: 'test', summary: 'Test' },
          },
        },
      };

      const utcpManual = converter.convertToUtcp(openApiSpec);

      expect(utcpManual.metadata?.original_title).toBe('My Great API');
      expect(utcpManual.metadata?.original_version).toBe('2.1.0');
      expect(utcpManual.metadata?.converted_from).toBe('openapi');
    });
  });

  describe('JSON Conversion', () => {
    it('should convert from JSON string', () => {
      const jsonSpec = JSON.stringify({
        openapi: '3.0.0',
        info: { title: 'API', version: '1.0.0' },
        paths: {
          '/test': {
            get: { operationId: 'test', summary: 'Test endpoint' },
          },
        },
      });

      const manual = converter.convertFromJson(jsonSpec);

      expect(manual.tools).toHaveLength(1);
      expect(manual.tools[0].name).toBe('test');
    });
  });
});

