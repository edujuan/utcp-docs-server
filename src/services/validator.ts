/**
 * UTCP Manual Validator
 * Validates UTCP manuals against the specification
 */

import AjvModule from 'ajv';
import type { ErrorObject } from 'ajv';
import addFormatsModule from 'ajv-formats';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { UtcpManual, ValidationResult, ValidationError } from '../types/utcp.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Handle both CommonJS and ESM imports
const Ajv = (AjvModule as any).default || AjvModule;
const addFormats = (addFormatsModule as any).default || addFormatsModule;

export class UtcpValidator {
  private ajv: any;
  private validateManual: any;

  constructor() {
    this.ajv = new Ajv({ 
      allErrors: true,
      strict: false,
      validateFormats: true
    });
    addFormats(this.ajv);
    
    // Load schema
    const schemaPath = join(__dirname, '../schemas/utcp-manual.schema.json');
    const schema = JSON.parse(readFileSync(schemaPath, 'utf-8'));
    this.validateManual = this.ajv.compile(schema);
  }

  validate(manual: any): ValidationResult {
    const errors: ValidationError[] = [];

    // JSON Schema validation
    const valid = this.validateManual(manual);
    
    if (!valid && this.validateManual.errors) {
      errors.push(...this.formatAjvErrors(this.validateManual.errors));
    }

    // Additional UTCP-specific validation
    if (manual && typeof manual === 'object') {
      errors.push(...this.validateUtcpSpecific(manual));
    }

    return {
      valid: errors.filter(e => e.severity === 'error').length === 0,
      errors,
    };
  }

  private formatAjvErrors(ajvErrors: ErrorObject[]): ValidationError[] {
    return ajvErrors.map(error => ({
      path: error.instancePath || '/',
      message: this.formatErrorMessage(error),
      severity: 'error' as const,
    }));
  }

  private formatErrorMessage(error: ErrorObject): string {
    const path = error.instancePath || 'root';
    
    switch (error.keyword) {
      case 'required':
        return `Missing required field: ${error.params.missingProperty}`;
      case 'type':
        return `Expected type ${error.params.type}`;
      case 'enum':
        return `Value must be one of: ${error.params.allowedValues?.join(', ')}`;
      case 'pattern':
        return `Value does not match required pattern`;
      case 'minLength':
        return `String must be at least ${error.params.limit} characters`;
      case 'format':
        return `Invalid ${error.params.format} format`;
      default:
        return error.message || 'Validation error';
    }
  }

  private validateUtcpSpecific(manual: UtcpManual): ValidationError[] {
    const errors: ValidationError[] = [];

    // Validate UTCP version
    if (manual.utcp_version && !this.isValidVersion(manual.utcp_version)) {
      errors.push({
        path: '/utcp_version',
        message: 'Invalid UTCP version format. Expected format: X.Y or X.Y.Z',
        severity: 'error',
      });
    }

    // Validate tools
    if (manual.tools && Array.isArray(manual.tools)) {
      manual.tools.forEach((tool, index) => {
        errors.push(...this.validateTool(tool, index));
      });
    }

    // Check for duplicate tool names
    if (manual.tools) {
      const names = manual.tools.map(t => t.name);
      const duplicates = names.filter((name, index) => names.indexOf(name) !== index);
      
      if (duplicates.length > 0) {
        errors.push({
          path: '/tools',
          message: `Duplicate tool names found: ${[...new Set(duplicates)].join(', ')}`,
          severity: 'error',
        });
      }
    }

    return errors;
  }

  private validateTool(tool: any, index: number): ValidationError[] {
    const errors: ValidationError[] = [];
    const basePath = `/tools/${index}`;

    // Validate tool name conventions
    if (tool.name && !/^[a-z0-9_]+$/.test(tool.name)) {
      errors.push({
        path: `${basePath}/name`,
        message: `Tool name "${tool.name}" must use snake_case (lowercase letters, numbers, and underscores only)`,
        severity: 'error',
      });
    }

    // Validate description length
    if (tool.description && tool.description.length < 10) {
      errors.push({
        path: `${basePath}/description`,
        message: 'Tool description should be at least 10 characters for clarity',
        severity: 'warning',
      });
    }

    // Validate call template specifics
    if (tool.tool_call_template) {
      errors.push(...this.validateCallTemplate(tool.tool_call_template, basePath));
    }

    // Validate inputs
    if (tool.inputs) {
      errors.push(...this.validateInputs(tool.inputs, basePath));
    }

    return errors;
  }

  private validateCallTemplate(template: any, basePath: string): ValidationError[] {
    const errors: ValidationError[] = [];
    const templatePath = `${basePath}/tool_call_template`;

    switch (template.call_template_type) {
      case 'http':
      case 'streamable_http':
        if (!template.url) {
          errors.push({
            path: templatePath,
            message: 'HTTP template requires a URL',
            severity: 'error',
          });
        }
        
        if (template.url && !this.isValidUrl(template.url)) {
          errors.push({
            path: `${templatePath}/url`,
            message: 'Invalid URL format. Must be a valid HTTP/HTTPS URL or contain template variables',
            severity: 'warning',
          });
        }

        if (!template.http_method) {
          errors.push({
            path: templatePath,
            message: 'HTTP template requires http_method',
            severity: 'error',
          });
        }
        break;

      case 'sse':
        if (!template.url) {
          errors.push({
            path: templatePath,
            message: 'SSE template requires a URL',
            severity: 'error',
          });
        }
        break;

      case 'cli':
        if (!template.command) {
          errors.push({
            path: templatePath,
            message: 'CLI template requires a command',
            severity: 'error',
          });
        }
        break;

      case 'mcp':
        if (!template.server_url || !template.tool_name) {
          errors.push({
            path: templatePath,
            message: 'MCP template requires both server_url and tool_name',
            severity: 'error',
          });
        }
        break;

      case 'text':
        if (!template.template) {
          errors.push({
            path: templatePath,
            message: 'Text template requires a template string',
            severity: 'error',
          });
        }
        break;
    }

    return errors;
  }

  private validateInputs(inputs: any, basePath: string): ValidationError[] {
    const errors: ValidationError[] = [];
    const inputsPath = `${basePath}/inputs`;

    if (inputs.type !== 'object') {
      errors.push({
        path: inputsPath,
        message: 'Inputs type must be "object"',
        severity: 'error',
      });
    }

    if (!inputs.properties || Object.keys(inputs.properties).length === 0) {
      errors.push({
        path: `${inputsPath}/properties`,
        message: 'Inputs should have at least one property defined',
        severity: 'warning',
      });
    }

    // Validate each property has a description
    if (inputs.properties) {
      Object.entries(inputs.properties).forEach(([key, prop]: [string, any]) => {
        if (!prop.description) {
          errors.push({
            path: `${inputsPath}/properties/${key}`,
            message: `Property "${key}" should have a description for better AI understanding`,
            severity: 'warning',
          });
        }
      });
    }

    return errors;
  }

  private isValidVersion(version: string): boolean {
    return /^\d+\.\d+(\.\d+)?$/.test(version);
  }

  private isValidUrl(url: string): boolean {
    // Allow template variables in URLs
    if (url.includes('${')) {
      return true;
    }
    
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  validateJson(jsonString: string): ValidationResult {
    try {
      const manual = JSON.parse(jsonString);
      return this.validate(manual);
    } catch (error) {
      return {
        valid: false,
        errors: [{
          path: '/',
          message: `Invalid JSON: ${error instanceof Error ? error.message : 'Unknown error'}`,
          severity: 'error',
        }],
      };
    }
  }
}

