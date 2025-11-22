# RAG Implementation for UTCP Agent

## Overview

The UTCP Agent has been upgraded with a sophisticated RAG (Retrieval-Augmented Generation) architecture that provides ultra-specialist knowledge of UTCP documentation.

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     UTCP Agent (LLM)                        │
│  - Loads 20k token prompt from file                        │
│  - Uses condensed UTCP docs                                 │
│  - OpenAI GPT-4 Turbo                                       │
└────────────┬────────────────────────────────────────────────┘
             │
             │ Uses
             ▼
┌─────────────────────────────────────────────────────────────┐
│                     RAG Service                             │
│  - Semantic search with query expansion                     │
│  - Result reranking by relevance                            │
│  - Multi-query search                                       │
│  - Related document discovery                               │
└────────────┬────────────────────────────────────────────────┘
             │
             │ Uses
             ▼
┌─────────────────────────────────────────────────────────────┐
│               Documentation Service                         │
│  - Keyword-based search                                     │
│  - Document loading and parsing                             │
└─────────────────────────────────────────────────────────────┘
```

## Key Features

### 1. RAG Service (`src/services/rag-service.ts`)

**Purpose**: Provides advanced semantic search over UTCP documentation

**Key Methods**:
- `search()` - Enhanced semantic search with query expansion and reranking
- `expandQuery()` - Expands queries with semantically related terms
- `rerankResults()` - Reranks by semantic relevance using multiple factors
- `getRelatedDocs()` - Finds related documents based on seed document
- `multiQuerySearch()` - Searches across multiple queries and combines results

**Semantic Scoring Factors**:
1. **Exact phrase match** (+100 points) - Highest signal
2. **Title relevance** (+20 per word) - Titles indicate main topics
3. **Word proximity** (+15) - Words appearing close together
4. **Section relevance** (+20) - Matches query intent with section type
5. **Code examples** (+25) - When user asks for examples
6. **Technical term density** (+30 each) - Matches UTCP-specific terms
7. **Question type matching** (+35) - "What is X?" matches definitions

### 2. Ultra-Specialist Agent (`src/services/utcp-agent.ts`)

**Purpose**: OpenAI-powered expert with deep UTCP knowledge

**Key Improvements**:
- **20k Token Prompt**: Loads condensed UTCP docs (~16k words)
- **Template-Based Prompts**: Loads prompt from `src/content/agent-system-prompt.txt`
- **RAG Integration**: Uses RAG service for semantic document retrieval
- **Example Generation**: Automatically generates relevant examples
- **Conversation Support**: Maintains context across turns

**Prompt Structure**:
```
System Prompt Template
├── Role Definition (Expert consultant)
├── Answer Guidelines (5 key principles)
├── Response Format (structured answers)
├── Key Topics (specialization areas)
├── UTCP Documentation (20k tokens)
├── Search Results (RAG-retrieved context)
└── Examples (Auto-generated when needed)
```

### 3. Condensed Documentation (`src/content/utcp-docs-condensed.txt`)

- **Size**: 6,500 lines (~16,299 words ≈ 20k tokens)
- **Source**: First 6,500 lines of `llms.txt`
- **Coverage**: Core UTCP specification
- **Purpose**: Fits within model context while providing comprehensive knowledge

### 4. Prompt Template (`src/content/agent-system-prompt.txt`)

- **Modular Design**: Separate file for easy editing
- **Placeholders**: `{UTCP_DOCS}`, `{SEARCH_RESULTS}`, `{EXAMPLES}`
- **Guidelines**: Clear instructions for response quality
- **Best Practices**: Embedded UTCP expertise

## Query Expansion

The RAG service automatically expands queries with related terms:

| Query Contains | Expands To |
|---------------|------------|
| `auth`, `token`, `api key` | authentication, auth, security, credentials, authorization |
| `http`, `rest`, `api` | http, protocol, request, response, endpoint, api |
| `cli`, `command`, `shell` | cli, command, execution, shell, terminal |
| `body`, `payload`, `post` | body_template, request body, POST, PUT, payload |
| `query`, `parameter` | query_params, url, GET, parameters |
| `header` | headers, http header, request header |
| `stream`, `sse`, `real-time` | streaming, sse, server-sent events, real-time |
| `mcp` | mcp, model context protocol, integration |

## Test Coverage

### RAG Service Tests (`tests/services/rag-service.test.ts`)
- **30 tests** covering:
  - Basic search functionality
  - Query expansion logic
  - Semantic scoring algorithms
  - Result reranking
  - Related document discovery
  - Multi-query search
  - Section-specific search
  - Edge cases

### UTCP Agent Tests (`tests/services/utcp-agent.test.ts`)
- **20 tests** covering:
  - Initialization with/without API key
  - RAG service integration
  - OpenAI API calls
  - Example generation detection
  - Conversation history support
  - Response formatting
  - Error handling
  - Multi-turn chat

**Total**: 50 comprehensive tests - all passing ✅

## Usage

### Basic Query
```typescript
const agent = new UtcpAgent(ragService, generator, apiKey);
const response = await agent.ask('How do I use HTTP authentication?');

console.log(response.answer);
console.log(response.sources);
console.log(response.examples); // Auto-generated if relevant
```

### Multi-turn Conversation
```typescript
const history = [
  { role: 'user', content: 'What is UTCP?' },
  { role: 'assistant', content: 'UTCP is...' }
];

const response = await agent.ask('Tell me more about protocols', history);
```

### Using RAG Service Directly
```typescript
const ragService = new RAGService(docService);

// Basic search
const results = await ragService.search('http authentication', {
  limit: 10,
  excerptLength: 2000,
  minRelevance: 50
});

// Multi-query search
const combined = await ragService.multiQuerySearch([
  'http protocol',
  'authentication methods',
  'body template'
]);

// Related documents
const related = await ragService.getRelatedDocs(seedDoc, 5);
```

## Performance Characteristics

### RAG Service
- **Query Expansion**: O(1) - Pattern matching
- **Semantic Scoring**: O(n) - Linear in result count
- **Reranking**: O(n log n) - Sorting by score
- **Multi-query**: O(k*n) - k queries, n results each

### Agent
- **Prompt Loading**: Lazy loaded, cached after first use
- **Context Size**: ~20k tokens (UTCP docs) + 2-4k (search results) + message history
- **Response Time**: ~2-5 seconds (depends on OpenAI API)

## Configuration

### Environment Variables
```bash
OPENAI_API_KEY=sk-...  # Required for agent
```

### RAG Search Options
```typescript
interface RAGSearchOptions {
  limit?: number;          // Max results (default: 10)
  excerptLength?: number;  // Excerpt size (default: 2000)
  section?: string;        // Filter by section
  minRelevance?: number;   // Min semantic score (default: 0)
}
```

## Files Modified/Created

### Created
- `src/services/rag-service.ts` - RAG service implementation
- `src/content/agent-system-prompt.txt` - Prompt template
- `src/content/utcp-docs-condensed.txt` - Condensed UTCP docs
- `tests/services/rag-service.test.ts` - RAG service tests

### Modified
- `src/services/utcp-agent.ts` - Now uses RAG service, loads prompt from file
- `src/handlers/toolHandlers.ts` - Instantiates RAG service, passes to agent
- `src/types/handlers.ts` - Added conversation_history to AskExpertArgs
- `tests/services/utcp-agent.test.ts` - Updated for RAG integration

## Benefits

1. **Better Search Quality**: Semantic ranking vs keyword matching
2. **Modular Architecture**: RAG service can be reused by other tools
3. **Extensive Context**: 20k token prompt makes agent a true specialist
4. **Easy Customization**: Prompt in separate file for easy updates
5. **Comprehensive Testing**: 50 tests ensure reliability
6. **Query Intelligence**: Automatic expansion and reranking
7. **Example Generation**: Context-aware example creation

## Next Steps

Potential enhancements:
1. Add caching for frequently searched queries
2. Implement vector embeddings for even better semantic search
3. Add user feedback loop to improve ranking
4. Create domain-specific prompt variants
5. Add streaming response support
6. Implement query understanding (intent detection)

