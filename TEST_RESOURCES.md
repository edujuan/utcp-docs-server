# Testing MCP Resources

## Available Resources

The UTCP Docs MCP Server provides 6 resources:

1. **utcp://docs/full** - Complete UTCP documentation (9,700+ lines)
2. **utcp://docs/introduction** - UTCP introduction
3. **utcp://docs/protocols** - All protocol documentation  
4. **utcp://examples/weather** - Weather API example (JSON)
5. **utcp://examples/github** - GitHub API example (JSON)
6. **utcp://schema/manual** - JSON Schema for validation

## Why Resources Might Not Show

MCP Resources are different from Tools:
- **Tools** = Functions you call (search, validate, generate)
- **Resources** = Files you can read (documentation, examples, schemas)

## How to Access Resources in Cursor

Resources in MCP are typically accessed by the AI agent automatically when needed, not through a UI. They work like this:

1. When you ask a question about UTCP, I can read from `utcp://docs/full`
2. When I need an example, I can read from `utcp://examples/weather`
3. When validating, I can read from `utcp://schema/manual`

## Troubleshooting

If resources aren't showing:

1. **Restart Cursor** - MCP servers need restart to pick up changes
2. **Check Server Status** - Look at MCP logs in Cursor settings
3. **Verify Build** - Make sure `npm run build` completed successfully

## Testing Resource Access

To test if resources work, ask:
- "Read the full UTCP documentation"
- "Show me the weather example from resources"
- "What's in the UTCP schema resource?"

The AI should be able to access these even if they don't show in a UI.

