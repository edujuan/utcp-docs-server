# Quick Start Guide

Get up and running with the UTCP Documentation MCP Server in 5 minutes.

## Installation

```bash
npm install -g utcp-docs-mcp-server
```

## Configuration

### For Claude Desktop

1. Open Claude Desktop config:
   ```bash
   # macOS
   open ~/Library/Application\ Support/Claude/claude_desktop_config.json
   
   # Windows
   notepad %APPDATA%\Claude\claude_desktop_config.json
   ```

2. Add the server:
   ```json
   {
     "mcpServers": {
       "utcp-docs": {
         "command": "utcp-mcp-server"
       }
     }
   }
   ```

3. Restart Claude Desktop

### For Cursor IDE

1. Create `.cursor/mcp.json` in your project:
   ```json
   {
     "mcpServers": {
       "utcp-docs": {
         "command": "npx",
         "args": ["utcp-mcp-server"]
       }
     }
   }
   ```

2. Restart Cursor

## First Steps

### 1. Search Documentation

Ask Claude/Cursor:
```
Search the UTCP documentation for HTTP authentication
```

### 2. Generate a Manual

Ask:
```
Generate a UTCP manual for a weather API that gets current weather for a location
```

### 3. Validate a Manual

Ask:
```
Validate this UTCP manual: [paste your manual]
```

### 4. Get Examples

Ask:
```
Show me a UTCP example for the GitHub API
```

## Common Commands

| What you want | Ask Claude/Cursor |
|---------------|-------------------|
| Learn UTCP basics | "What is UTCP? Show me the introduction" |
| HTTP protocol | "How do I implement UTCP for HTTP APIs?" |
| CLI tools | "Show me UTCP examples for CLI tools" |
| Authentication | "How do I add authentication to my UTCP manual?" |
| Validate manual | "Validate my UTCP manual" |
| Convert OpenAPI | "Convert this OpenAPI spec to UTCP" |
| Best practices | "What are UTCP best practices for naming tools?" |

## Example Workflow

### Creating a Weather Tool

1. **Ask for examples:**
   ```
   Show me the weather API example from UTCP docs
   ```

2. **Generate your own:**
   ```
   Generate a UTCP manual for OpenWeatherMap API with these details:
   - Tool name: get_weather
   - Endpoint: https://api.openweathermap.org/data/2.5/weather
   - Method: GET
   - Parameters: location (required), units (optional)
   - Include API key authentication
   ```

3. **Validate it:**
   ```
   Validate the generated manual
   ```

4. **Get best practices:**
   ```
   What are UTCP best practices for authentication?
   ```

## Troubleshooting

### Server not responding?

1. Check Claude Desktop / Cursor logs
2. Verify installation: `which utcp-mcp-server`
3. Restart the application

### Validation errors?

Ask:
```
Why is my UTCP manual invalid? [paste the error]
```

The server will search documentation and provide guidance.

## Next Steps

- Read the [full README](README.md)
- Check out [usage examples](docs/USAGE.md)
- Browse [example manuals](docs/examples/)
- View the [changelog](CHANGELOG.md)

## Get Help

- 📖 [Full Documentation](README.md)
- 💬 [GitHub Discussions](https://github.com/yourusername/utcp-docs-mcp-server/discussions)
- 🐛 [Report Issues](https://github.com/yourusername/utcp-docs-mcp-server/issues)

---

**Ready to build?** Start by asking Claude or Cursor to help you create your first UTCP manual! 🚀

