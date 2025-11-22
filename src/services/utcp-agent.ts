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

export type PerformanceMode = 'fast' | 'balanced' | 'accurate';

export interface PerformanceConfig {
  ragLimit: number;
  excerptLength: number;
  includeFullDocs: boolean;
  maxTokens: number;
  temperature: number;
  timeout: number;        // Timeout in milliseconds
  maxRetries: number;     // Number of retry attempts
}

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
  performanceMode?: PerformanceMode;
  promptTokensEstimate?: number;
}

// Performance mode configurations
const PERFORMANCE_CONFIGS: Record<PerformanceMode, PerformanceConfig> = {
  fast: {
    ragLimit: 5,           // Fewer search results
    excerptLength: 800,    // Shorter excerpts
    includeFullDocs: false, // Skip full documentation
    maxTokens: 1500,       // Shorter responses
    temperature: 0.3,      // Slightly higher for faster generation
    timeout: 15000,        // 15 seconds timeout
    maxRetries: 2,         // 2 retries for fast mode
  },
  balanced: {
    ragLimit: 7,
    excerptLength: 1200,
    includeFullDocs: false, // Still skip full docs, RAG is enough
    maxTokens: 2000,
    temperature: 0.2,
    timeout: 30000,        // 30 seconds timeout
    maxRetries: 3,         // 3 retries for balanced mode
  },
  accurate: {
    ragLimit: 10,
    excerptLength: 2000,
    includeFullDocs: true, // Even in accurate mode, RAG should be sufficient
    maxTokens: 2500,
    temperature: 0.1,
    timeout: 60000,        // 60 seconds timeout
    maxRetries: 3,         // 3 retries for accurate mode
  },
};

export class UtcpAgent {
  private openai: OpenAI | null = null;
  private apiKey?: string;
  private promptTemplate: string | null = null;
  private utcpDocs: string | null = null;
  private performanceMode: PerformanceMode;

  constructor(
    private ragService: RAGService,
    private generator: UtcpGenerator,
    apiKey?: string,
    performanceMode: PerformanceMode = 'accurate'
  ) {
    this.apiKey = apiKey;
    this.performanceMode = performanceMode;
  }

  /**
   * Set the performance mode
   */
  setPerformanceMode(mode: PerformanceMode): void {
    this.performanceMode = mode;
    console.error(`🎛️  Performance mode set to: ${mode}`);
  }

  /**
   * Get current performance configuration
   */
  getPerformanceConfig(): PerformanceConfig {
    return PERFORMANCE_CONFIGS[this.performanceMode];
  }

  /**
   * Execute a function with timeout and retry logic
   */
  private async executeWithRetry<T>(
    fn: () => Promise<T>,
    config: PerformanceConfig,
    operationName: string
  ): Promise<T> {
    let lastError: Error | null = null;
    
    for (let attempt = 0; attempt <= config.maxRetries; attempt++) {
      try {
        // Create timeout promise
        const timeoutPromise = new Promise<never>((_, reject) => {
          setTimeout(() => {
            reject(new Error(`Operation timed out after ${config.timeout}ms`));
          }, config.timeout);
        });

        // Race between operation and timeout
        const result = await Promise.race([fn(), timeoutPromise]);
        
        if (attempt > 0) {
          console.error(`✅ ${operationName} succeeded on retry attempt ${attempt}`);
        }
        
        return result;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        
        // Check if it's a timeout or retriable error
        const isTimeout = lastError.message.includes('timed out');
        const isRetriable = isTimeout || this.isRetriableError(lastError);
        
        if (attempt < config.maxRetries && isRetriable) {
          // Calculate exponential backoff delay
          const baseDelay = 1000; // 1 second
          const delay = baseDelay * Math.pow(2, attempt);
          const jitter = Math.random() * 500; // Add jitter
          const totalDelay = delay + jitter;
          
          console.error(
            `⚠️  ${operationName} ${isTimeout ? 'timed out' : 'failed'} on attempt ${attempt + 1}/${config.maxRetries + 1}. ` +
            `Retrying in ${Math.round(totalDelay)}ms...`
          );
          
          await new Promise(resolve => setTimeout(resolve, totalDelay));
        } else {
          // Out of retries or non-retriable error
          throw lastError;
        }
      }
    }
    
    throw lastError || new Error(`${operationName} failed after ${config.maxRetries} retries`);
  }

  /**
   * Check if an error is retriable
   */
  private isRetriableError(error: Error): boolean {
    const retriableMessages = [
      'rate_limit',
      'timeout',
      'network',
      'ECONNRESET',
      'ETIMEDOUT',
      'ENOTFOUND',
      '429', // Rate limit
      '500', // Internal server error
      '502', // Bad gateway
      '503', // Service unavailable
      '504', // Gateway timeout
    ];
    
    return retriableMessages.some(msg => 
      error.message.toLowerCase().includes(msg.toLowerCase())
    );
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
    conversationHistory?: Array<{ role: 'user' | 'assistant'; content: string }>,
    mode?: PerformanceMode
  ): Promise<AgentResponse> {
    const totalStart = Date.now();
    
    // Use provided mode or fall back to instance mode
    const effectiveMode = mode || this.performanceMode;
    const config = PERFORMANCE_CONFIGS[effectiveMode];
    
    console.error(`🎛️  Using ${effectiveMode} mode (RAG: ${config.ragLimit} results × ${config.excerptLength} chars, timeout: ${config.timeout}ms, retries: ${config.maxRetries})`);
    
    // Store partial results for fallback
    let searchResults: Array<{ title: string; section: string; content: string; semanticScore: number }> = [];
    let examples: ExampleManual[] = [];
    
    try {
      // Load resources (with retry)
      const loadStart = Date.now();
      await this.executeWithRetry(
        () => this.loadResources(),
        config,
        'Resource loading'
      );
      console.error(`⏱️  Resource loading: ${Date.now() - loadStart}ms`);

      // Use RAG to find relevant documentation (with retry)
      const ragStart = Date.now();
      searchResults = await this.executeWithRetry(
        () => this.ragService.search(question, {
          limit: config.ragLimit,
          excerptLength: config.excerptLength,
          minRelevance: 0,
        }),
        config,
        'RAG search'
      );
      console.error(`⏱️  RAG search: ${Date.now() - ragStart}ms`);

      // Detect if question needs examples
      const needsExamples = this.detectExampleNeed(question);
      let examples: ExampleManual[] = [];

      if (needsExamples.needed) {
        const exampleStart = Date.now();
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
        console.error(`⏱️  Example generation: ${Date.now() - exampleStart}ms`);
      }

      // Build the system prompt with injected content
      const promptStart = Date.now();
      const systemPrompt = this.buildSystemPrompt(searchResults, examples, config.includeFullDocs);
      const promptLength = systemPrompt.length;
      const promptTokensEstimate = Math.ceil(promptLength / 4);
      console.error(`⏱️  Prompt building: ${Date.now() - promptStart}ms (${promptLength} chars ≈ ${promptTokensEstimate} tokens)`);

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

      // Call OpenAI (lazy-initialized, with retry)
      const apiStart = Date.now();
      const response = await this.executeWithRetry(
        () => this.getOpenAI().chat.completions.create({
          model: 'gpt-4-turbo-preview',
          messages,
          temperature: config.temperature,
          max_tokens: config.maxTokens,
        }),
        config,
        'OpenAI API call'
      );
      console.error(`⏱️  OpenAI API call: ${Date.now() - apiStart}ms`);

      const answer = response.choices[0]?.message?.content || 'No response generated.';

      // Format sources
      const sources = searchResults.slice(0, 5).map(result => ({
        title: result.title,
        section: result.section,
        relevance: result.semanticScore,
      }));

      console.error(`⏱️  TOTAL TIME: ${Date.now() - totalStart}ms`);
      console.error(`📊 Token usage - Prompt: ${response.usage?.prompt_tokens || 0}, Completion: ${response.usage?.completion_tokens || 0}`);

      return {
        answer,
        sources,
        examples: examples.length > 0 ? examples : undefined,
        performanceMode: effectiveMode,
        promptTokensEstimate,
      };
    } catch (error) {
      console.error(`⏱️  TOTAL TIME (with error): ${Date.now() - totalStart}ms`);
      console.error(`❌ Error:`, error);
      
      // Try to provide partial results if available
      if (searchResults.length > 0) {
        console.error(`⚠️  Providing fallback response with ${searchResults.length} search results`);
        
        const sources = searchResults.slice(0, 5).map(result => ({
          title: result.title,
          section: result.section,
          relevance: result.semanticScore,
        }));
        
        // Create a fallback response with available search results
        const fallbackAnswer = this.createFallbackResponse(question, searchResults, error);
        
        return {
          answer: fallbackAnswer,
          sources,
          examples: examples.length > 0 ? examples : undefined,
          performanceMode: effectiveMode,
          promptTokensEstimate: 0,
        };
      }
      
      // No partial results available, throw detailed error
      if (error instanceof Error) {
        const isTimeout = error.message.includes('timed out');
        const errorType = isTimeout ? 'timeout' : 'error';
        const suggestion = isTimeout 
          ? `Try using a faster performance mode (current: ${effectiveMode}) or simplify your question.`
          : 'Please try again or rephrase your question.';
        
        throw new Error(
          `UTCP Expert Agent ${errorType}: ${error.message}\n\n` +
          `Performance mode: ${effectiveMode} (timeout: ${config.timeout}ms, retries: ${config.maxRetries})\n` +
          `Suggestion: ${suggestion}`
        );
      }
      throw error;
    }
  }

  /**
   * Create a fallback response when LLM fails but we have search results
   */
  private createFallbackResponse(
    question: string,
    searchResults: Array<{ title: string; section: string; content: string; semanticScore: number }>,
    error: unknown
  ): string {
    const errorMsg = error instanceof Error ? error.message : String(error);
    const isTimeout = errorMsg.includes('timed out');
    
    let response = `# ⚠️ ${isTimeout ? 'Timeout' : 'Error'} - Partial Results Available\n\n`;
    response += `The AI agent ${isTimeout ? 'timed out' : 'encountered an error'}, but I found ${searchResults.length} relevant documentation sections for your question:\n\n`;
    response += `**Your Question:** ${question}\n\n`;
    response += `---\n\n`;
    
    // Include top search results
    searchResults.slice(0, 3).forEach((result, i) => {
      response += `## ${i + 1}. ${result.title} (${result.section})\n\n`;
      response += `**Relevance Score:** ${result.semanticScore.toFixed(1)}\n\n`;
      response += `${result.content.substring(0, 500)}${result.content.length > 500 ? '...' : ''}\n\n`;
      response += `---\n\n`;
    });
    
    response += `\n\n**Note:** This is a fallback response due to ${isTimeout ? 'timeout' : 'an error'}. `;
    response += `You may want to try:\n`;
    response += `- Using a faster performance mode\n`;
    response += `- Asking a more specific question\n`;
    response += `- Breaking down your question into smaller parts\n`;
    
    return response;
  }

  /**
   * Build the complete system prompt with injected content
   */
  private buildSystemPrompt(
    searchResults: Array<{ title: string; section: string; content: string; semanticScore: number }>,
    examples: ExampleManual[],
    includeFullDocs: boolean = false
  ): string {
    if (!this.promptTemplate) {
      throw new Error('Prompt template not loaded');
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

    // Conditionally include full docs (for legacy/accurate mode if needed)
    const docsText = includeFullDocs && this.utcpDocs 
      ? this.utcpDocs 
      : 'Full documentation omitted - relying on RAG search results above.';

    // Inject content into template
    return this.promptTemplate
      .replace('{UTCP_DOCS}', docsText)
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
