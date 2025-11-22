/**
 * Tests for UTCP Validator
 */

import { describe, it, expect } from 'vitest';
import { UtcpValidator } from '../../src/services/validator.js';

describe('UtcpValidator', () => {
  const validator = new UtcpValidator();

  describe('Valid Manuals', () => {
    it('should validate a correct HTTP tool manual', () => {
      const manual = {
        manual_version: '1.0.0',
        utcp_version: '1.0.1',
        tools: [{
          name: 'get_weather',
          description: 'Get current weather for a location',
          inputs: {
            type: 'object',
            properties: {
              location: {
                type: 'string',
                description: 'City name',
              },
            },
            required: ['location'],
          },
          tool_call_template: {
            call_template_type: 'http',
            url: 'https://api.example.com/weather',
            http_method: 'GET',
          },
        }],
      };

      const result = validator.validate(manual);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should validate a CLI tool manual', () => {
      const manual = {
        manual_version: '1.0.0',
        utcp_version: '1.0.1',
        tools: [{
          name: 'git_status',
          description: 'Show git repository status',
          inputs: {
            type: 'object',
            properties: {},
          },
          tool_call_template: {
            call_template_type: 'cli',
            command: 'git',
            args: ['status'],
          },
        }],
      };

      const result = validator.validate(manual);
      expect(result.valid).toBe(true);
    });

    it('should validate an MCP tool manual', () => {
      const manual = {
        manual_version: '1.0.0',
        utcp_version: '1.0.1',
        tools: [{
          name: 'query_database',
          description: 'Query the database',
          inputs: {
            type: 'object',
            properties: {
              query: {
                type: 'string',
                description: 'SQL query',
              },
            },
            required: ['query'],
          },
          tool_call_template: {
            call_template_type: 'mcp',
            server_url: 'http://localhost:3000',
            tool_name: 'query',
          },
        }],
      };

      const result = validator.validate(manual);
      expect(result.valid).toBe(true);
    });
  });

  describe('Invalid Manuals', () => {
    it('should reject manual with missing required fields', () => {
      const manual = {
        manual_version: '1.0.0',
        // Missing utcp_version
        tools: [],
      };

      const result = validator.validate(manual);
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should reject manual with invalid tool name (not snake_case)', () => {
      const manual = {
        manual_version: '1.0.0',
        utcp_version: '1.0.1',
        tools: [{
          name: 'GetWeather', // Invalid: should be snake_case
          description: 'Get weather data',
          inputs: {
            type: 'object',
            properties: {},
          },
          tool_call_template: {
            call_template_type: 'http',
            url: 'https://api.example.com',
            http_method: 'GET',
          },
        }],
      };

      const result = validator.validate(manual);
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.message.includes('snake_case'))).toBe(true);
    });

    it('should reject HTTP template without URL', () => {
      const manual = {
        manual_version: '1.0.0',
        utcp_version: '1.0.1',
        tools: [{
          name: 'test_tool',
          description: 'Test tool',
          inputs: {
            type: 'object',
            properties: {},
          },
          tool_call_template: {
            call_template_type: 'http',
            // Missing url
            http_method: 'GET',
          },
        }],
      };

      const result = validator.validate(manual);
      expect(result.valid).toBe(false);
    });

    it('should reject manual with duplicate tool names', () => {
      const manual = {
        manual_version: '1.0.0',
        utcp_version: '1.0.1',
        tools: [
          {
            name: 'get_data',
            description: 'Get data 1',
            inputs: { type: 'object', properties: {} },
            tool_call_template: {
              call_template_type: 'http',
              url: 'https://api.example.com/1',
              http_method: 'GET',
            },
          },
          {
            name: 'get_data', // Duplicate
            description: 'Get data 2',
            inputs: { type: 'object', properties: {} },
            tool_call_template: {
              call_template_type: 'http',
              url: 'https://api.example.com/2',
              http_method: 'GET',
            },
          },
        ],
      };

      const result = validator.validate(manual);
      expect(result.valid).toBe(false);
      expect(result.errors.some(e => e.message.includes('Duplicate'))).toBe(true);
    });

    it('should warn about short descriptions', () => {
      const manual = {
        manual_version: '1.0.0',
        utcp_version: '1.0.1',
        tools: [{
          name: 'test_tool',
          description: 'Test', // Too short
          inputs: {
            type: 'object',
            properties: {},
          },
          tool_call_template: {
            call_template_type: 'http',
            url: 'https://api.example.com',
            http_method: 'GET',
          },
        }],
      };

      const result = validator.validate(manual);
      expect(result.errors.some(e => e.severity === 'warning')).toBe(true);
    });
  });

  describe('Authentication Validation', () => {
    it('should validate API key authentication', () => {
      const manual = {
        manual_version: '1.0.0',
        utcp_version: '1.0.1',
        tools: [{
          name: 'test_tool',
          description: 'Test tool with auth',
          inputs: { type: 'object', properties: {} },
          tool_call_template: {
            call_template_type: 'http',
            url: 'https://api.example.com',
            http_method: 'GET',
          },
        }],
        auth: {
          auth_type: 'api_key',
          api_key: '${API_KEY}',
          var_name: 'X-API-Key',
          location: 'header',
        },
      };

      const result = validator.validate(manual);
      expect(result.valid).toBe(true);
    });

    it('should validate bearer token authentication', () => {
      const manual = {
        manual_version: '1.0.0',
        utcp_version: '1.0.1',
        tools: [{
          name: 'test_tool',
          description: 'Test tool with bearer auth',
          inputs: { type: 'object', properties: {} },
          tool_call_template: {
            call_template_type: 'http',
            url: 'https://api.example.com',
            http_method: 'GET',
          },
        }],
        auth: {
          auth_type: 'bearer',
          token: '${BEARER_TOKEN}',
        },
      };

      const result = validator.validate(manual);
      expect(result.valid).toBe(true);
    });
  });

  describe('JSON Validation', () => {
    it('should validate JSON string', () => {
      const jsonString = JSON.stringify({
        manual_version: '1.0.0',
        utcp_version: '1.0.1',
        tools: [{
          name: 'test_tool',
          description: 'Test tool for validation purposes',
          inputs: { type: 'object', properties: {} },
          tool_call_template: {
            call_template_type: 'http',
            url: 'https://api.example.com',
            http_method: 'GET',
          },
        }],
      });

      const result = validator.validateJson(jsonString);
      // Log errors if validation fails
      if (!result.valid) {
        console.log('Validation errors:', result.errors);
      }
      expect(result.valid).toBe(true);
    });

    it('should reject invalid JSON', () => {
      const result = validator.validateJson('{ invalid json }');
      expect(result.valid).toBe(false);
      expect(result.errors[0].message).toContain('Invalid JSON');
    });
  });
});

