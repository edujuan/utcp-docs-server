# Testing the UTCP MCP Server

This guide shows you how to test the MCP server before integrating with Claude or Cursor.

## Quick Test Commands

```bash
# Run all tests
npm test

# Run in watch mode
npm run test:watch

# Run with coverage
npm run test:coverage

# Build the project
npm run build

# Run locally
npm run dev
```

## Manual Testing with MCP Inspector

The MCP Inspector is a tool for testing MCP servers interactively.

### Install MCP Inspector

```bash
npm install -g @modelcontextprotocol/inspector
```

### Test Your Server

```bash
# Start the inspector
npx @modelcontextprotocol/inspector node dist/index.js

# Or use npm script
npm run dev
```

The inspector will start a web interface where you can:
1. Call tools interactively
2. View resources
3. Inspect responses
4. Test error handling

## Testing Each Tool

### 1. Test Documentation Search

**Input:**
```json
{
  "name": "search_utcp_docs",
  "arguments": {
    "query": "HTTP authentication",
    "section": "protocols",
    "limit": 3
  }
}
```

**Expected:** Returns 3 relevant documentation sections about HTTP authentication.

### 2. Test Manual Validation

**Input:**
```json
{
  "name": "validate_utcp_manual",
  "arguments": {
    "manual": {
      "manual_version": "1.0.0",
      "utcp_version": "1.0.1",
      "tools": [{
        "name": "get_weather",
        "description": "Get current weather for a location",
        "inputs": {
          "type": "object",
          "properties": {
            "location": {
              "type": "string",
              "description": "City name"
            }
          },
          "required": ["location"]
        },
        "tool_call_template": {
          "call_template_type": "http",
          "url": "https://api.example.com/weather",
          "http_method": "GET"
        }
      }]
    }
  }
}
```

**Expected:** Returns `✅ Valid UTCP Manual`

### 3. Test Manual Generation

**Input:**
```json
{
  "name": "generate_utcp_manual",
  "arguments": {
    "tool_name": "send_email",
    "description": "Send an email via API",
    "protocol": "http",
    "endpoint": "https://api.sendgrid.com/v3/mail/send",
    "method": "POST",
    "parameters": {
      "to": {
        "type": "string",
        "description": "Recipient email",
        "required": true
      },
      "subject": {
        "type": "string",
        "description": "Email subject",
        "required": true
      }
    },
    "include_auth": true
  }
}
```

**Expected:** Returns a complete UTCP manual JSON.

### 4. Test OpenAPI Conversion

**Input:**
```json
{
  "name": "convert_openapi_to_utcp",
  "arguments": {
    "openapi_spec": {
      "openapi": "3.0.0",
      "info": {
        "title": "Test API",
        "version": "1.0.0"
      },
      "servers": [{
        "url": "https://api.example.com"
      }],
      "paths": {
        "/users": {
          "get": {
            "operationId": "getUsers",
            "summary": "List users"
          }
        }
      }
    }
  }
}
```

**Expected:** Returns converted UTCP manual with one tool.

### 5. Test Examples

**Input:**
```json
{
  "name": "get_utcp_examples",
  "arguments": {
    "use_case": "github"
  }
}
```

**Expected:** Returns GitHub API example manual.

### 6. Test Best Practices

**Input:**
```json
{
  "name": "get_best_practices",
  "arguments": {
    "topic": "naming"
  }
}
```

**Expected:** Returns naming conventions guide.

## Testing Resources

### List Resources

The server should expose these resources:

```
utcp://docs/full
utcp://docs/introduction
utcp://docs/protocols
utcp://examples/weather
utcp://examples/github
utcp://schema/manual
```

### Read a Resource

**Input:**
```json
{
  "uri": "utcp://examples/weather"
}
```

**Expected:** Returns weather API example JSON.

## Integration Testing

### Test with Claude Desktop

1. **Configure:**
   ```json
   {
     "mcpServers": {
       "utcp-docs": {
         "command": "node",
         "args": ["/path/to/dist/index.js"]
       }
     }
   }
   ```

2. **Test in Claude:**
   ```
   User: Search the UTCP documentation for HTTP protocols
   ```

3. **Verify:** Claude should call `search_utcp_docs` tool.

### Test with Cursor

1. **Configure:** `.cursor/mcp.json`
   ```json
   {
     "mcpServers": {
       "utcp-docs": {
         "command": "node",
         "args": ["/path/to/dist/index.js"]
       }
     }
   }
   ```

2. **Test in Cursor:**
   ```
   Generate a UTCP manual for a REST API
   ```

3. **Verify:** Cursor should call `generate_utcp_manual` tool.

## Error Testing

### Test Invalid Input

**Invalid Tool Name:**
```json
{
  "name": "validate_utcp_manual",
  "arguments": {
    "manual": {
      "manual_version": "1.0.0",
      "utcp_version": "1.0.1",
      "tools": [{
        "name": "InvalidName",  // Should be snake_case
        "description": "Test tool",
        "inputs": { "type": "object", "properties": {} },
        "tool_call_template": {
          "call_template_type": "http",
          "url": "https://example.com",
          "http_method": "GET"
        }
      }]
    }
  }
}
```

**Expected:** Returns validation error about snake_case.

### Test Missing Fields

```json
{
  "name": "validate_utcp_manual",
  "arguments": {
    "manual": {
      "manual_version": "1.0.0",
      "tools": []  // Missing utcp_version
    }
  }
}
```

**Expected:** Returns error about missing `utcp_version`.

## Performance Testing

### Search Performance

```bash
# Time a search query
time echo '{"query": "HTTP"}' | node dist/index.js
```

**Expected:** < 100ms response time

### Validation Performance

```bash
# Time validation
time node -e 'require("./dist/services/validator.js").validate(...)'
```

**Expected:** < 50ms for typical manual

## Debugging

### Enable Debug Logging

```bash
LOG_LEVEL=debug npm run dev
```

### Check Server Output

The server logs to stderr:
```
UTCP Documentation MCP Server initialized
Loaded 55 documentation sections
UTCP Documentation MCP Server running on stdio
```

### Test Stdio Communication

```bash
# Send a test request
echo '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' | node dist/index.js
```

## Test Checklist

Before deploying, verify:

- [ ] All unit tests pass (`npm test`)
- [ ] Build succeeds (`npm run build`)
- [ ] Server starts without errors (`npm run dev`)
- [ ] Can search documentation
- [ ] Can validate manuals
- [ ] Can generate manuals
- [ ] Can convert OpenAPI
- [ ] Can get examples
- [ ] Can get best practices
- [ ] All resources accessible
- [ ] Error handling works
- [ ] Claude/Cursor integration works

## Continuous Testing

### Watch Mode

```bash
# Auto-run tests on file changes
npm run test:watch
```

### Pre-commit Hook

Add to `.git/hooks/pre-commit`:
```bash
#!/bin/sh
npm test
npm run build
```

## Troubleshooting Tests

### Tests Fail

```bash
# Clear build and reinstall
rm -rf dist node_modules package-lock.json
npm install
npm run build
npm test
```

### Build Fails

```bash
# Check TypeScript errors
npx tsc --noEmit
```

### Server Doesn't Start

```bash
# Check for port conflicts
lsof -i :3000

# Check file permissions
ls -la dist/index.js

# Rebuild
npm run build
```

## Test Results

All tests should pass:

```
✓ tests/services/generator.test.ts  (10 tests)
✓ tests/services/converter.test.ts  (10 tests)
✓ tests/services/validator.test.ts  (12 tests)

Test Files  3 passed (3)
     Tests  32 passed (32)
```

## Next Steps

Once all tests pass:

1. ✅ Configure in Claude Desktop or Cursor
2. ✅ Test in real environment
3. ✅ Create your first UTCP manual
4. ✅ Share feedback!

---

**Need help?** Check the [README](README.md) or [open an issue](https://github.com/yourusername/utcp-docs-mcp-server/issues).

