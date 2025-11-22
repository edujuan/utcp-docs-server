/**
 * Tests for UTCP Expert LLM Agent with RAG
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { UtcpAgent } from '../../src/services/utcp-agent.js';
import { RAGService } from '../../src/services/rag-service.js';
import { UtcpGenerator } from '../../src/services/generator.js';
import type { EnhancedSearchResult } from '../../src/services/rag-service.js';

// Mock fs/promises
vi.mock('fs/promises', () => ({
  readFile: vi.fn().mockResolvedValue('Mock prompt template\n{UTCP_DOCS}\n{SEARCH_RESULTS}\n{EXAMPLES}'),
}));

// Mock OpenAI module
const mockCreate = vi.fn();
vi.mock('openai', () => {
  return {
    default: class MockOpenAI {
      chat = {
        completions: {
          create: mockCreate,
        },
      };
    },
  };
});

describe('UtcpAgent with RAG', () => {
  let agent: UtcpAgent;
  let mockRagService: RAGService;
  let mockGenerator: UtcpGenerator;

  beforeEach(() => {
    // Reset mocks
    vi.clearAllMocks();
    
    // Create mock RAG service
    mockRagService = {
      search: vi.fn(),
    } as any;

    // Create mock generator
    mockGenerator = {
      generateExampleManual: vi.fn(),
    } as any;

    // Create agent with mocked dependencies
    agent = new UtcpAgent(mockRagService, mockGenerator, 'test-api-key');
  });

  describe('Initialization', () => {
    it('should initialize with API key from constructor', () => {
      const agentWithKey = new UtcpAgent(mockRagService, mockGenerator, 'my-key');
      expect(agentWithKey).toBeDefined();
    });

    it('should initialize with API key from environment', () => {
      process.env.OPENAI_API_KEY = 'env-key';
      const agentFromEnv = new UtcpAgent(mockRagService, mockGenerator);
      expect(agentFromEnv).toBeDefined();
      delete process.env.OPENAI_API_KEY;
    });
  });

  describe('RAG Search Integration', () => {
    it('should use RAG service for semantic search', async () => {
      const mockResults: EnhancedSearchResult[] = [
        {
          title: 'HTTP Protocol',
          section: 'protocols',
          content: 'HTTP protocol documentation content here',
          excerpt: 'HTTP protocol excerpt',
          relevance: 95,
          path: 'protocols/http.md',
          semanticScore: 150,
          matchReasons: ['Exact phrase match', 'Title match (2 words)'],
        },
      ];

      vi.mocked(mockRagService.search).mockResolvedValue(mockResults);
      mockCreate.mockResolvedValue({
        choices: [{ message: { content: 'Test response' } }],
      });

      await agent.ask('How does HTTP work?');

      expect(mockRagService.search).toHaveBeenCalledWith(
        'How does HTTP work?',
        expect.objectContaining({
          limit: 10,
          excerptLength: 2000,
          minRelevance: 0,
        })
      );
    });

    it('should handle no documentation found', async () => {
      vi.mocked(mockRagService.search).mockResolvedValue([]);
      mockCreate.mockResolvedValue({
        choices: [{ message: { content: 'Based on general knowledge...' } }],
      });

      const response = await agent.ask('Unknown topic');

      expect(response.answer).toContain('Based on general knowledge');
      expect(response.sources).toHaveLength(0);
    });

    it('should prioritize high semantic score results', async () => {
      const mockResults: EnhancedSearchResult[] = [
        {
          title: 'HTTP Core',
          section: 'protocols',
          content: 'Core HTTP content',
          excerpt: 'Core excerpt',
          relevance: 80,
          path: 'protocols/http-core.md',
          semanticScore: 200,
          matchReasons: ['Exact phrase match'],
        },
        {
          title: 'HTTP Basics',
          section: 'guides',
          content: 'Basic HTTP content',
          excerpt: 'Basic excerpt',
          relevance: 90,
          path: 'guides/http-basics.md',
          semanticScore: 50,
          matchReasons: ['Title match (1 word)'],
        },
      ];

      vi.mocked(mockRagService.search).mockResolvedValue(mockResults);
      mockCreate.mockResolvedValue({
        choices: [{ message: { content: 'Answer based on semantic scores' } }],
      });

      const response = await agent.ask('HTTP protocol details');

      expect(response.sources[0].relevance).toBeGreaterThan(response.sources[1].relevance);
    });
  });

  describe('OpenAI Integration', () => {
    it('should call OpenAI with system prompt and question', async () => {
      const mockResults: EnhancedSearchResult[] = [];
      vi.mocked(mockRagService.search).mockResolvedValue(mockResults);
      mockCreate.mockResolvedValue({
        choices: [{ message: { content: 'AI response' } }],
      });

      await agent.ask('Test question');

      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          model: 'gpt-4-turbo-preview',
          messages: expect.arrayContaining([
            expect.objectContaining({ role: 'system' }),
            expect.objectContaining({ role: 'user', content: 'Test question' }),
          ]),
        })
      );
    });

    it('should set appropriate temperature for precise answers', async () => {
      vi.mocked(mockRagService.search).mockResolvedValue([]);
      mockCreate.mockResolvedValue({
        choices: [{ message: { content: 'Response' } }],
      });

      await agent.ask('Question');

      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          temperature: 0.2,
        })
      );
    });

    it('should handle OpenAI API errors', async () => {
      vi.mocked(mockRagService.search).mockResolvedValue([]);
      mockCreate.mockRejectedValue(new Error('API rate limit exceeded'));

      await expect(agent.ask('Question')).rejects.toThrow('LLM Agent error: API rate limit exceeded');
    });
  });

  describe('Example Generation', () => {
    it('should detect when examples are needed', async () => {
      vi.mocked(mockRagService.search).mockResolvedValue([]);
      vi.mocked(mockGenerator.generateExampleManual).mockReturnValue({
        manual_version: '1.0.0',
        utcp_version: '1.0.1',
        tools: [],
      });
      mockCreate.mockResolvedValue({
        choices: [{ message: { content: 'Here is an example...' } }],
      });

      await agent.ask('Show me an HTTP example');

      expect(mockGenerator.generateExampleManual).toHaveBeenCalledWith('weather');
    });

    it('should generate CLI examples for CLI questions', async () => {
      vi.mocked(mockRagService.search).mockResolvedValue([]);
      vi.mocked(mockGenerator.generateExampleManual).mockReturnValue({
        manual_version: '1.0.0',
        utcp_version: '1.0.1',
        tools: [],
      });
      mockCreate.mockResolvedValue({
        choices: [{ message: { content: 'CLI example provided' } }],
      });

      await agent.ask('Show me a CLI command example');

      expect(mockGenerator.generateExampleManual).toHaveBeenCalledWith('cli-tool');
    });

    it('should not generate examples when not requested', async () => {
      vi.mocked(mockRagService.search).mockResolvedValue([]);
      mockCreate.mockResolvedValue({
        choices: [{ message: { content: 'Explanation without example' } }],
      });

      await agent.ask('What is UTCP?');

      expect(mockGenerator.generateExampleManual).not.toHaveBeenCalled();
    });

    it('should include examples in response when generated', async () => {
      vi.mocked(mockRagService.search).mockResolvedValue([]);
      vi.mocked(mockGenerator.generateExampleManual).mockReturnValue({
        manual_version: '1.0.0',
        utcp_version: '1.0.1',
        tools: [{
          name: 'test_tool',
          description: 'Test tool',
          inputs: { type: 'object', properties: {} },
          tool_call_template: { 
            call_template_type: 'http', 
            url: 'https://api.example.com',
            http_method: 'GET'
          },
        }],
      });
      mockCreate.mockResolvedValue({
        choices: [{ message: { content: 'Response with examples' } }],
      });

      const response = await agent.ask('Give me an example');

      expect(response.examples).toBeDefined();
      expect(response.examples?.length).toBeGreaterThan(0);
    });
  });

  describe('Conversation History', () => {
    it('should support conversation history', async () => {
      vi.mocked(mockRagService.search).mockResolvedValue([]);
      mockCreate.mockResolvedValue({
        choices: [{ message: { content: 'Follow-up response' } }],
      });

      const history = [
        { role: 'user' as const, content: 'What is UTCP?' },
        { role: 'assistant' as const, content: 'UTCP is a protocol...' },
      ];

      await agent.ask('Tell me more', history);

      expect(mockCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          messages: expect.arrayContaining([
            expect.objectContaining({ role: 'user', content: 'What is UTCP?' }),
            expect.objectContaining({ role: 'assistant', content: 'UTCP is a protocol...' }),
            expect.objectContaining({ role: 'user', content: 'Tell me more' }),
          ]),
        })
      );
    });

    it('should limit conversation history to last 10 messages', async () => {
      vi.mocked(mockRagService.search).mockResolvedValue([]);
      mockCreate.mockResolvedValue({
        choices: [{ message: { content: 'Response' } }],
      });

      const history = Array.from({ length: 20 }, (_, i) => ({
        role: (i % 2 === 0 ? 'user' : 'assistant') as 'user' | 'assistant',
        content: `Message ${i}`,
      }));

      await agent.ask('New question', history);

      const callArgs = mockCreate.mock.calls[0][0];
      const messages = callArgs.messages;
      // System message + 10 history + current question
      expect(messages.length).toBeLessThanOrEqual(12);
    });
  });

  describe('Response Formatting', () => {
    it('should return answer with sources', async () => {
      const mockResults: EnhancedSearchResult[] = [
        {
          title: 'Doc 1',
          section: 'protocols',
          content: 'Content 1',
          excerpt: 'Excerpt 1',
          relevance: 95,
          path: 'doc1.md',
          semanticScore: 150,
          matchReasons: ['Match'],
        },
      ];

      vi.mocked(mockRagService.search).mockResolvedValue(mockResults);
      mockCreate.mockResolvedValue({
        choices: [{ message: { content: 'Detailed answer' } }],
      });

      const response = await agent.ask('Question');

      expect(response.answer).toBe('Detailed answer');
      expect(response.sources).toHaveLength(1);
      expect(response.sources[0].title).toBe('Doc 1');
      expect(response.sources[0].section).toBe('protocols');
    });

    it('should limit sources to top 5 results', async () => {
      const mockResults: EnhancedSearchResult[] = Array.from({ length: 10 }, (_, i) => ({
        title: `Doc ${i}`,
        section: 'protocols',
        content: `Content ${i}`,
        excerpt: `Excerpt ${i}`,
        relevance: 100 - i,
        path: `doc${i}.md`,
        semanticScore: 200 - i * 10,
        matchReasons: ['Match'],
      }));

      vi.mocked(mockRagService.search).mockResolvedValue(mockResults);
      mockCreate.mockResolvedValue({
        choices: [{ message: { content: 'Answer' } }],
      });

      const response = await agent.ask('Question');

      expect(response.sources).toHaveLength(5);
    });
  });

  describe('Prompt Template Loading', () => {
    it('should load prompt template and docs on first call', async () => {
      vi.mocked(mockRagService.search).mockResolvedValue([]);
      mockCreate.mockResolvedValue({
        choices: [{ message: { content: 'Response' } }],
      });

      await agent.ask('First question');
      await agent.ask('Second question');

      // fs.readFile should be called (mocked at module level)
      const { readFile } = await import('fs/promises');
      expect(readFile).toHaveBeenCalled();
    });
  });

  describe('Multi-turn Chat', () => {
    it('should handle chat with message array', async () => {
      vi.mocked(mockRagService.search).mockResolvedValue([]);
      mockCreate.mockResolvedValue({
        choices: [{ message: { content: 'Chat response' } }],
      });

      const messages = [
        { role: 'user' as const, content: 'First message' },
        { role: 'assistant' as const, content: 'First response' },
        { role: 'user' as const, content: 'Second message' },
      ];

      const response = await agent.chat(messages);

      expect(response.answer).toBe('Chat response');
    });

    it('should throw error if no messages provided', async () => {
      await expect(agent.chat([])).rejects.toThrow('No messages provided');
    });

    it('should throw error if last message is not from user', async () => {
      const messages = [
        { role: 'user' as const, content: 'User message' },
        { role: 'assistant' as const, content: 'Assistant message' },
      ];

      await expect(agent.chat(messages)).rejects.toThrow('Last message must be from user');
    });
  });
});
