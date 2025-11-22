/**
 * Tests for UTCP Generator
 */

import { describe, it, expect } from 'vitest';
import { UtcpGenerator } from '../../src/services/generator.js';

describe('UtcpGenerator', () => {
  const generator = new UtcpGenerator();

  describe('Manual Generation', () => {
    it('should generate HTTP tool manual', () => {
      const manual = generator.generateManual({
        toolName: 'get_users',
        description: 'Fetch list of users from the API',
        protocol: 'http',
        endpoint: 'https://api.example.com/users',
        method: 'GET',
        parameters: {
          limit: {
            type: 'integer',
            description: 'Maximum number of users to return',
            default: 10,
          },
        },
      });

      expect(manual.utcp_version).toBe('1.0.1');
      expect(manual.tools).toHaveLength(1);
      expect(manual.tools[0].name).toBe('get_users');
      expect(manual.tools[0].tool_call_template.call_template_type).toBe('http');
    });

    it('should generate CLI tool manual', () => {
      const manual = generator.generateManual({
        toolName: 'git_status',
        description: 'Check git repository status',
        protocol: 'cli',
      });

      expect(manual.tools[0].tool_call_template.call_template_type).toBe('cli');
      expect(manual.tools[0].name).toBe('git_status');
    });

    it('should generate MCP tool manual', () => {
      const manual = generator.generateManual({
        toolName: 'query_db',
        description: 'Query the database',
        protocol: 'mcp',
        endpoint: 'sqlite://./data.db',
      });

      expect(manual.tools[0].tool_call_template.call_template_type).toBe('mcp');
    });

    it('should include authentication when requested', () => {
      const manual = generator.generateManual({
        toolName: 'test_tool',
        description: 'Test tool with auth',
        protocol: 'http',
        includeAuth: true,
        authType: 'api_key',
      });

      expect(manual.auth).toBeDefined();
      expect(manual.auth?.auth_type).toBe('api_key');
    });

    it('should handle required parameters', () => {
      const manual = generator.generateManual({
        toolName: 'create_user',
        description: 'Create a new user',
        protocol: 'http',
        method: 'POST',
        parameters: {
          username: {
            type: 'string',
            description: 'Username for the new user',
            required: true,
          },
          email: {
            type: 'string',
            description: 'Email address',
            required: true,
          },
        },
      });

      expect(manual.tools[0].inputs.required).toContain('username');
      expect(manual.tools[0].inputs.required).toContain('email');
    });
  });

  describe('Example Manuals', () => {
    it('should generate weather example', () => {
      const example = generator.generateExampleManual('weather');

      expect(example.tools).toHaveLength(1);
      expect(example.tools[0].name).toBe('get_current_weather');
      expect(example.auth).toBeDefined();
    });

    it('should generate GitHub example', () => {
      const example = generator.generateExampleManual('github');

      expect(example.tools.length).toBeGreaterThan(0);
      expect(example.auth?.auth_type).toBe('bearer');
    });

    it('should generate database example', () => {
      const example = generator.generateExampleManual('database');

      expect(example.tools[0].tool_call_template.call_template_type).toBe('mcp');
    });

    it('should generate CLI example', () => {
      const example = generator.generateExampleManual('cli-tool');

      expect(example.tools[0].tool_call_template.call_template_type).toBe('cli');
    });
  });

  describe('REST API Template', () => {
    it('should generate template from endpoints', () => {
      const manual = generator.generateRestApiTemplate(
        'User API',
        'https://api.example.com',
        [
          { path: '/users', method: 'GET', description: 'List users' },
          { path: '/users/{id}', method: 'GET', description: 'Get user by ID' },
          { path: '/users', method: 'POST', description: 'Create user' },
        ]
      );

      expect(manual.tools).toHaveLength(3);
      expect(manual.metadata?.api_name).toBe('User API');
      
      // Check path parameter extraction
      const getUserTool = manual.tools.find(t => t.name.includes('users_id'));
      expect(getUserTool?.inputs.properties).toHaveProperty('id');
      expect(getUserTool?.inputs.required).toContain('id');
    });
  });
});

