# Quick Setup: UTCP Expert LLM Agent

## ✅ Implementation Complete!

Your MCP server now has an OpenAI-powered expert agent that can answer any UTCP question!

## 🚀 Quick Start

### 1. Get an OpenAI API Key

1. Go to https://platform.openai.com/api-keys
2. Create a new API key
3. Copy the key (starts with `sk-...`)

### 2. Set Environment Variable

**Option A: Terminal**
```bash
export OPENAI_API_KEY="sk-your-key-here"
```

**Option B: .env file**
```bash
# Create .env in project root
echo 'OPENAI_API_KEY=sk-your-key-here' > .env
```

**Option C: Cursor/Claude config**
```json
{
  "mcpServers": {
    "utcp-docs": {
      "command": "node",
      "args": ["/path/to/utpc-docs-mcp-server/dist/index.js"],
      "env": {
        "OPENAI_API_KEY": "sk-your-key-here"
      }
    }
  }
}
```

### 3. Test It!

In Cursor or with an MCP client:

```typescript
// Call the agent
{
  "tool": "ask_utcp_expert",
  "arguments": {
    "question": "How do I authenticate with bearer tokens?"
  }
}
```

## 📋 What Was Built

### New Files Created:
- `src/services/utcp-agent.ts` - OpenAI-powered expert agent (300 lines)
- `UTCP_AGENT.md` - Complete documentation
- `SETUP_AGENT.md` - This setup guide

### Modified Files:
- `src/handlers/toolHandlers.ts` - Added `askExpert()` handler
- `src/server.ts` - Registered `ask_utcp_expert` tool
- `src/types/handlers.ts` - Added `AskExpertArgs` type
- `README.md` - Updated with agent info
- `package.json` - Added OpenAI dependency

### Deleted Files:
- `src/services/conversational-agent.ts` - Replaced with simpler agent

## 🎯 How It Works

```
User Question
    ↓
MCP Tool Call: ask_utcp_expert
    ↓
UtcpAgent Service:
  1. Searches UTCP docs (up to 10 most relevant)
  2. Builds context with docs + examples
  3. Calls OpenAI GPT-4 Turbo
  4. Returns answer + sources
    ↓
User Gets Expert Answer
```

## 💡 Key Features

✅ **Powered by GPT-4 Turbo** - Latest, most capable model  
✅ **Grounded in docs** - Always uses actual UTCP documentation  
✅ **Source attribution** - Shows which docs were used  
✅ **Auto examples** - Includes code when needed  
✅ **Best practices** - Suggests proper approaches  
✅ **Lean & simple** - No session management, no complexity  

## 🧪 Example Questions to Try

### Learning
- "What is UTCP and why should I use it?"
- "Explain the difference between HTTP and SSE protocols"
- "What fields are required in a UTCP manual?"

### Building
- "How do I create a tool for the GitHub API?"
- "Show me a complete example of OAuth2 authentication"
- "How do I handle query parameters in HTTP tools?"

### Debugging
- "Why is my tool name failing validation?"
- "My authentication isn't working, what could be wrong?"
- "How do I fix 'body_template required' error?"

### Advanced
- "How do I chain multiple CLI commands together?"
- "What's the best way to handle large streaming responses?"
- "Can I use UTCP with my existing MCP server?"

## 💰 Cost Estimate

- **Model**: GPT-4 Turbo Preview
- **Input**: ~$0.01 per 1K tokens
- **Output**: ~$0.03 per 1K tokens
- **Typical Question**: $0.02-0.05 per answer
- **Budget**: ~200-500 questions for $10

## 🔒 Security

- ✅ API key stored in environment variables only
- ✅ Never logged or committed to code
- ✅ Questions/answers sent to OpenAI (review their privacy policy)
- ✅ No personal data collected by this server

## 🐛 Troubleshooting

### "OpenAI API key not configured"
**Fix:** Set `OPENAI_API_KEY` environment variable

### Agent is slow
**Reason:** GPT-4 Turbo takes 5-15 seconds for detailed answers  
**Options:** 
- Normal for complex questions
- Can switch to GPT-3.5-turbo for faster responses (edit `utcp-agent.ts`)

### Agent gives wrong answers
**Fix:** Ask more specific questions or include more context

### Rate limit errors
**Fix:** You've hit OpenAI API rate limits. Wait a moment or upgrade plan.

## 📚 Documentation

- **Full Guide**: See `UTCP_AGENT.md`
- **Architecture**: See implementation in `src/services/utcp-agent.ts`
- **Examples**: Try the questions above!

## 🎉 You're Done!

The UTCP Expert Agent is now live! Just set your OpenAI API key and start asking questions.

**Next Steps:**
1. Set `OPENAI_API_KEY`
2. Restart your MCP server
3. Ask Cursor about UTCP
4. The agent will answer!

---

**Questions?** Ask the agent: "How does the UTCP agent work?"

