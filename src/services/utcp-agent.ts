/**
 * UTCP Expert LLM Agent
 * An OpenAI-powered agent with deep UTCP knowledge using RAG
 */

import OpenAI from 'openai';
import { readFile } from 'fs/promises';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import { RAGService } from './rag-service.js';
import { UtcpGenerator } from './generator.js';
import type { UtcpManual } from '../types/utcp.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export interface ExampleManual {
  title: string;
  manual: UtcpManual;
}

export interface AgentResponse {
  answer: string;
  sources: Array<{
    title: string;
    section: string;
    relevance: number;
  }>;
  examples?: ExampleManual[];
}

export class UtcpAgent {
  private openai: OpenAI | null = null;
  private apiKey?: string;
  private promptTemplate: string | null = null;
  private utcpDocs: string | null = null;

  constructor(
    private ragService: RAGService,
    private generator: UtcpGenerator,
    apiKey?: string
  ) {
    this.apiKey = apiKey;
  }

  /**
   * Lazy-initialize OpenAI client only when needed
   */
  private getOpenAI(): OpenAI {
    if (!this.openai) {
      this.openai = new OpenAI({
        apiKey: this.apiKey || process.env.OPENAI_API_KEY,
      });
    }
    return this.openai;
  }

  /**
   * Load prompt template and UTCP docs (lazy loading)
   */
  private async loadResources(): Promise<void> {
    if (this.promptTemplate && this.utcpDocs) {
      return; // Already loaded
    }

    // Load prompt template
    const promptPath = join(__dirname, '../content/agent-system-prompt.txt');
    this.promptTemplate = await readFile(promptPath, 'utf-8');

    // Load condensed UTCP docs
    const docsPath = join(__dirname, '../content/utcp-docs-condensed.txt');
    this.utcpDocs = await readFile(docsPath, 'utf-8');
  }

  /**
   * Ask the UTCP expert agent a question
   */
  async ask(
    question: string,
    conversationHistory?: Array<{ role: 'user' | 'assistant'; content: string }>
  ): Promise<AgentResponse> {
    try {
      // Load resources
      await this.loadResources();

      // Use RAG to find relevant documentation
      const searchResults = await this.ragService.search(question, {
        limit: 10,
        excerptLength: 2000,
        minRelevance: 0,
      });

      // Detect if question needs examples
      const needsExamples = this.detectExampleNeed(question);
      let examples: ExampleManual[] = [];

      if (needsExamples.needed) {
        // Generate relevant examples
        for (const protocol of needsExamples.protocols) {
          try {
            const example = await this.generateExampleForProtocol(protocol, question);
            if (example) {
              examples.push(example);
            }
          } catch (err) {
            // Skip if example generation fails
            console.error(`Failed to generate ${protocol} example:`, err);
          }
        }
      }

      // Build the system prompt with injected content
      const systemPrompt = this.buildSystemPrompt(searchResults, examples);

      // Build conversation messages
      const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
        { role: 'system', content: systemPrompt },
      ];

      // Add conversation history if provided
      if (conversationHistory && conversationHistory.length > 0) {
        for (const msg of conversationHistory.slice(-10)) {
          // Keep last 10 messages
          messages.push({
            role: msg.role,
            content: msg.content,
          });
        }
      }

      // Add current question
      messages.push({
        role: 'user',
        content: question,
      });

      // Call OpenAI (lazy-initialized)
      const response = await this.getOpenAI().chat.completions.create({
        model: 'gpt-4-turbo-preview',
        messages,
        temperature: 0.2, // Lower temp for more precise answers
        max_tokens: 2000,
      });

      const answer = response.choices[0]?.message?.content || 'No response generated.';

      // Format sources
      const sources = searchResults.slice(0, 5).map(result => ({
        title: result.title,
        section: result.section,
        relevance: result.semanticScore,
      }));

      return {
        answer,
        sources,
        examples: examples.length > 0 ? examples : undefined,
      };
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`LLM Agent error: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Build the complete system prompt with injected content
   */
  private buildSystemPrompt(
    searchResults: Array<{ title: string; section: string; content: string; semanticScore: number }>,
    examples: ExampleManual[]
  ): string {
    if (!this.promptTemplate || !this.utcpDocs) {
      throw new Error('Prompt template or docs not loaded');
    }

    // Format search results
    const searchResultsText = searchResults.length > 0
      ? searchResults
          .map(
            (r, i) =>
              `## Result ${i + 1}: ${r.title} (${r.section}) [Relevance: ${r.semanticScore.toFixed(1)}]\n\n${r.content}`
          )
          .join('\n\n---\n\n')
      : 'No specific search results. Use your general UTCP knowledge.';

    // Format examples
    const examplesText = examples.length > 0
      ? examples
          .map(
            (ex, i) =>
              `### Example ${i + 1}: ${ex.title}\n\n\`\`\`json\n${JSON.stringify(ex.manual, null, 2)}\n\`\`\``
          )
          .join('\n\n')
      : 'No specific examples provided.';

    // Inject content into template
    return this.promptTemplate
      .replace('{UTCP_DOCS}', this.utcpDocs!)
      .replace('{SEARCH_RESULTS}', searchResultsText)
      .replace('{EXAMPLES}', examplesText);
  }

  /**
   * Detect if question needs examples and which protocols
   */
  private detectExampleNeed(question: string): {
    needed: boolean;
    protocols: Array<'http' | 'cli' | 'mcp' | 'sse' | 'streamable_http'>;
  } {
    const lowerQuestion = question.toLowerCase();

    const protocolKeywords: Record<string, string[]> = {
      http: ['http', 'rest', 'api', 'endpoint', 'get', 'post', 'put', 'delete'],
      cli: ['cli', 'command', 'shell', 'terminal', 'execute'],
      mcp: ['mcp', 'model context'],
      sse: ['sse', 'server-sent', 'events', 'streaming', 'real-time'],
      streamable_http: ['stream', 'large data', 'chunked'],
    };

    const exampleTriggers = [
      'example',
      'show',
      'demonstrate',
      'how to',
      'sample',
      'template',
    ];

    const needsExamples = exampleTriggers.some(trigger =>
      lowerQuestion.includes(trigger)
    );

    const protocols: Array<'http' | 'cli' | 'mcp' | 'sse' | 'streamable_http'> = [];

    if (needsExamples) {
      for (const [protocol, keywords] of Object.entries(protocolKeywords)) {
        if (keywords.some(kw => lowerQuestion.includes(kw))) {
          protocols.push(protocol as any);
        }
      }

      // Default to HTTP if no specific protocol detected
      if (protocols.length === 0) {
        protocols.push('http');
      }
    }

    return {
      needed: needsExamples,
      protocols,
    };
  }

  /**
   * Generate an example for a specific protocol
   */
  private async generateExampleForProtocol(
    protocol: string,
    question: string
  ): Promise<ExampleManual | null> {
    const lowerQuestion = question.toLowerCase();

    // Map protocols to example use cases
    const exampleMap: Record<string, 'weather' | 'github' | 'database' | 'cli-tool'> = {
      http: 'weather',
      cli: 'cli-tool',
      mcp: 'weather', // Use weather as default for MCP
      sse: 'weather',
      streamable_http: 'github',
    };

    const useCase = exampleMap[protocol];
    if (!useCase) {
      return null;
    }

    const manual = this.generator.generateExampleManual(useCase);
    
    return {
      title: `${protocol.toUpperCase()} Example - ${useCase}`,
      manual,
    };
  }

  /**
   * Multi-turn conversation support
   */
  async chat(
    messages: Array<{ role: 'user' | 'assistant'; content: string }>
  ): Promise<AgentResponse> {
    if (messages.length === 0) {
      throw new Error('No messages provided');
    }

    const lastMessage = messages[messages.length - 1];
    if (lastMessage.role !== 'user') {
      throw new Error('Last message must be from user');
    }

    // Use conversation history for context
    const history = messages.slice(0, -1);
    return this.ask(lastMessage.content, history);
  }
}
