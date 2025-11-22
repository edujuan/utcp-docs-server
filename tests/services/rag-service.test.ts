/**
 * Tests for RAG Service
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { RAGService } from '../../src/services/rag-service.js';
import { DocumentationService } from '../../src/services/documentation.js';
import type { SearchResult } from '../../src/types/utcp.js';

describe('RAGService', () => {
  let ragService: RAGService;
  let mockDocService: DocumentationService;

  beforeEach(() => {
    // Create mock documentation service
    mockDocService = {
      search: vi.fn(),
    } as any;

    ragService = new RAGService(mockDocService);
  });

  describe('Basic Search', () => {
    it('should perform semantic search with default options', async () => {
      const mockResults: SearchResult[] = [
        {
          title: 'HTTP Protocol',
          section: 'protocols',
          content: 'HTTP is a protocol for web communication',
          excerpt: 'HTTP protocol details',
          relevance: 90,
          path: 'protocols/http.md',
        },
      ];

      vi.mocked(mockDocService.search).mockReturnValue(mockResults);

      const results = await ragService.search('http protocol');

      expect(mockDocService.search).toHaveBeenCalled();
      expect(results).toHaveLength(1);
      expect(results[0].title).toBe('HTTP Protocol');
      expect(results[0].semanticScore).toBeDefined();
      expect(results[0].matchReasons).toBeDefined();
    });

    it('should apply default search options', async () => {
      vi.mocked(mockDocService.search).mockReturnValue([]);

      await ragService.search('test query');

      expect(mockDocService.search).toHaveBeenCalledWith(
        expect.any(String),
        undefined,
        15, // limit * 1.5
        2000
      );
    });

    it('should respect custom limit option', async () => {
      vi.mocked(mockDocService.search).mockReturnValue([]);

      await ragService.search('test query', { limit: 5 });

      expect(mockDocService.search).toHaveBeenCalledWith(
        expect.any(String),
        undefined,
        7.5, // 5 * 1.5
        2000
      );
    });

    it('should filter by minimum relevance', async () => {
      const mockResults: SearchResult[] = [
        {
          title: 'High Relevance',
          section: 'protocols',
          content: 'High relevance content',
          excerpt: 'Excerpt 1',
          relevance: 100,
          path: 'doc1.md',
        },
        {
          title: 'Low Relevance',
          section: 'guides',
          content: 'Low relevance content',
          excerpt: 'Excerpt 2',
          relevance: 10,
          path: 'doc2.md',
        },
      ];

      vi.mocked(mockDocService.search).mockReturnValue(mockResults);

      const results = await ragService.search('test', { minRelevance: 50 });

      expect(results.length).toBeGreaterThan(0);
      results.forEach(r => {
        expect(r.semanticScore).toBeGreaterThanOrEqual(50);
      });
    });
  });

  describe('Query Expansion', () => {
    it('should expand authentication-related queries', async () => {
      vi.mocked(mockDocService.search).mockReturnValue([]);

      await ragService.search('api key authentication');

      const callArgs = vi.mocked(mockDocService.search).mock.calls[0];
      const expandedQuery = callArgs[0];

      expect(expandedQuery).toContain('authentication');
      expect(expandedQuery).toContain('auth');
    });

    it('should expand HTTP-related queries', async () => {
      vi.mocked(mockDocService.search).mockReturnValue([]);

      await ragService.search('rest api endpoint');

      const callArgs = vi.mocked(mockDocService.search).mock.calls[0];
      const expandedQuery = callArgs[0];

      expect(expandedQuery).toContain('http');
      expect(expandedQuery).toContain('protocol');
    });

    it('should expand CLI-related queries', async () => {
      vi.mocked(mockDocService.search).mockReturnValue([]);

      await ragService.search('command line interface');

      const callArgs = vi.mocked(mockDocService.search).mock.calls[0];
      const expandedQuery = callArgs[0];

      expect(expandedQuery).toContain('cli');
      expect(expandedQuery).toContain('command');
    });

    it('should expand streaming-related queries', async () => {
      vi.mocked(mockDocService.search).mockReturnValue([]);

      await ragService.search('server-sent events real-time');

      const callArgs = vi.mocked(mockDocService.search).mock.calls[0];
      const expandedQuery = callArgs[0];

      expect(expandedQuery).toContain('sse');
      expect(expandedQuery).toContain('streaming');
    });
  });

  describe('Semantic Scoring', () => {
    it('should boost exact phrase matches', async () => {
      const mockResults: SearchResult[] = [
        {
          title: 'API Key Auth',
          section: 'auth',
          content: 'api key authentication is used for...',
          excerpt: 'API key excerpt',
          relevance: 80,
          path: 'auth/api-key.md',
        },
      ];

      vi.mocked(mockDocService.search).mockReturnValue(mockResults);

      const results = await ragService.search('api key authentication');

      expect(results[0].semanticScore).toBeGreaterThan(80);
      expect(results[0].matchReasons).toContain('Exact phrase match');
    });

    it('should boost title matches', async () => {
      const mockResults: SearchResult[] = [
        {
          title: 'HTTP Protocol',
          section: 'protocols',
          content: 'Some content about protocols',
          excerpt: 'Protocol excerpt',
          relevance: 50,
          path: 'protocols/http.md',
        },
      ];

      vi.mocked(mockDocService.search).mockReturnValue(mockResults);

      const results = await ragService.search('http protocol');

      expect(results[0].semanticScore).toBeGreaterThan(50);
      expect(results[0].matchReasons.some(r => r.includes('Title match'))).toBe(true);
    });

    it('should detect and boost word proximity', async () => {
      const mockResults: SearchResult[] = [
        {
          title: 'Auth Guide',
          section: 'guides',
          content: 'api key is used for authentication and authorization',
          excerpt: 'Auth excerpt',
          relevance: 60,
          path: 'guides/auth.md',
        },
      ];

      vi.mocked(mockDocService.search).mockReturnValue(mockResults);

      const results = await ragService.search('api key');

      expect(results[0].semanticScore).toBeGreaterThan(60);
    });

    it('should boost section relevance', async () => {
      const mockResults: SearchResult[] = [
        {
          title: 'Protocol Guide',
          section: 'protocols',
          content: 'protocol documentation',
          excerpt: 'Protocol excerpt',
          relevance: 50,
          path: 'protocols/guide.md',
        },
      ];

      vi.mocked(mockDocService.search).mockReturnValue(mockResults);

      const results = await ragService.search('protocol implementation guide');

      expect(results[0].semanticScore).toBeGreaterThan(50);
      expect(results[0].matchReasons.some(r => r.includes('section'))).toBe(true);
    });

    it('should boost code examples when requested', async () => {
      const mockResults: SearchResult[] = [
        {
          title: 'HTTP Example',
          section: 'guides',
          content: 'Here is an example:\n```json\n{"key": "value"}\n```',
          excerpt: 'Example with code',
          relevance: 70,
          path: 'guides/example.md',
        },
      ];

      vi.mocked(mockDocService.search).mockReturnValue(mockResults);

      const results = await ragService.search('show me an example');

      expect(results[0].semanticScore).toBeGreaterThan(70);
      expect(results[0].matchReasons).toContain('Contains code examples');
    });

    it('should boost technical term matches', async () => {
      const mockResults: SearchResult[] = [
        {
          title: 'Call Template',
          section: 'api',
          content: 'The body_template field defines the request body',
          excerpt: 'Template excerpt',
          relevance: 60,
          path: 'api/template.md',
        },
      ];

      vi.mocked(mockDocService.search).mockReturnValue(mockResults);

      const results = await ragService.search('body_template field');

      expect(results[0].semanticScore).toBeGreaterThan(60);
      expect(results[0].matchReasons.some(r => r.includes('Technical term'))).toBe(true);
    });
  });

  describe('Result Reranking', () => {
    it('should rerank results by semantic score', async () => {
      const mockResults: SearchResult[] = [
        {
          title: 'Weakly Related',
          section: 'guides',
          content: 'Some unrelated content',
          excerpt: 'Excerpt 1',
          relevance: 90,
          path: 'doc1.md',
        },
        {
          title: 'Highly Related',
          section: 'protocols',
          content: 'HTTP protocol is used for HTTP requests',
          excerpt: 'Excerpt 2',
          relevance: 50,
          path: 'doc2.md',
        },
      ];

      vi.mocked(mockDocService.search).mockReturnValue(mockResults);

      const results = await ragService.search('http protocol');

      // The second doc should be ranked higher due to semantic relevance
      expect(results[0].title).toBe('Highly Related');
      expect(results[0].semanticScore).toBeGreaterThan(results[1]?.semanticScore || 0);
    });

    it('should handle empty results', async () => {
      vi.mocked(mockDocService.search).mockReturnValue([]);

      const results = await ragService.search('nonexistent query');

      expect(results).toHaveLength(0);
    });

    it('should limit final results to requested limit', async () => {
      const mockResults: SearchResult[] = Array.from({ length: 20 }, (_, i) => ({
        title: `Doc ${i}`,
        section: 'protocols',
        content: `Content ${i} with http`,
        excerpt: `Excerpt ${i}`,
        relevance: 100 - i,
        path: `doc${i}.md`,
      }));

      vi.mocked(mockDocService.search).mockReturnValue(mockResults);

      const results = await ragService.search('http', { limit: 5 });

      expect(results.length).toBeLessThanOrEqual(5);
    });
  });

  describe('Related Documents', () => {
    it('should find related documents based on seed', async () => {
      const seedDoc: SearchResult = {
        title: 'HTTP Protocol',
        section: 'protocols',
        content: 'HTTP protocol with authentication and headers',
        excerpt: 'HTTP excerpt',
        relevance: 90,
        path: 'protocols/http.md',
      };

      const mockResults: SearchResult[] = [
        {
          title: 'HTTP Protocol',
          section: 'protocols',
          content: 'HTTP protocol content',
          excerpt: 'Same doc',
          relevance: 100,
          path: 'protocols/http.md',
        },
        {
          title: 'Authentication',
          section: 'auth',
          content: 'Auth content',
          excerpt: 'Auth excerpt',
          relevance: 80,
          path: 'auth/overview.md',
        },
        {
          title: 'Headers Guide',
          section: 'guides',
          content: 'Headers guide',
          excerpt: 'Headers excerpt',
          relevance: 75,
          path: 'guides/headers.md',
        },
      ];

      vi.mocked(mockDocService.search).mockReturnValue(mockResults);

      const related = await ragService.getRelatedDocs(seedDoc, 2);

      expect(related.length).toBeLessThanOrEqual(2);
      // Should filter out the seed document itself
      related.forEach(doc => {
        expect(doc.path).not.toBe(seedDoc.path);
      });
    });

    it('should extract key concepts from document', async () => {
      const seedDoc: SearchResult = {
        title: 'HTTP Authentication',
        section: 'protocols',
        content: 'The http_method and auth_type fields define how authentication works with body_template',
        excerpt: 'Auth excerpt',
        relevance: 90,
        path: 'protocols/http-auth.md',
      };

      vi.mocked(mockDocService.search).mockReturnValue([]);

      await ragService.getRelatedDocs(seedDoc, 3);

      const callArgs = vi.mocked(mockDocService.search).mock.calls[0];
      const query = callArgs[0];

      // Should include technical terms and title words
      expect(query).toBeDefined();
      expect(query.length).toBeGreaterThan(0);
    });
  });

  describe('Multi-Query Search', () => {
    it('should search across multiple queries', async () => {
      const mockResults1: SearchResult[] = [
        {
          title: 'HTTP Doc',
          section: 'protocols',
          content: 'HTTP content',
          excerpt: 'HTTP excerpt',
          relevance: 90,
          path: 'http.md',
        },
      ];

      const mockResults2: SearchResult[] = [
        {
          title: 'CLI Doc',
          section: 'protocols',
          content: 'CLI content',
          excerpt: 'CLI excerpt',
          relevance: 85,
          path: 'cli.md',
        },
      ];

      vi.mocked(mockDocService.search)
        .mockReturnValueOnce(mockResults1)
        .mockReturnValueOnce(mockResults2);

      const results = await ragService.multiQuerySearch(['http protocol', 'cli command']);

      expect(results.length).toBe(2);
      expect(results.some(r => r.title === 'HTTP Doc')).toBe(true);
      expect(results.some(r => r.title === 'CLI Doc')).toBe(true);
    });

    it('should deduplicate results by path', async () => {
      const duplicateDoc: SearchResult = {
        title: 'Shared Doc',
        section: 'protocols',
        content: 'Shared content',
        excerpt: 'Shared excerpt',
        relevance: 90,
        path: 'shared.md',
      };

      vi.mocked(mockDocService.search)
        .mockReturnValueOnce([duplicateDoc])
        .mockReturnValueOnce([{ ...duplicateDoc, relevance: 85 }]);

      const results = await ragService.multiQuerySearch(['query 1', 'query 2']);

      // Should only include one instance of the duplicate
      expect(results.length).toBe(1);
      expect(results[0].path).toBe('shared.md');
    });

    it('should keep highest scoring duplicate', async () => {
      const doc1: SearchResult = {
        title: 'Doc',
        section: 'protocols',
        content: 'Content',
        excerpt: 'Excerpt',
        relevance: 90,
        path: 'doc.md',
      };

      const doc2: SearchResult = {
        ...doc1,
        relevance: 95,
      };

      vi.mocked(mockDocService.search)
        .mockReturnValueOnce([doc1])
        .mockReturnValueOnce([doc2]);

      const results = await ragService.multiQuerySearch(['query 1', 'query 2']);

      expect(results.length).toBe(1);
      // Should keep the one with higher semantic score
      expect(results[0].semanticScore).toBeGreaterThanOrEqual(90);
    });

    it('should sort combined results by score', async () => {
      const mockResults1: SearchResult[] = [
        {
          title: 'Low Score',
          section: 'guides',
          content: 'Content',
          excerpt: 'Excerpt',
          relevance: 50,
          path: 'low.md',
        },
      ];

      const mockResults2: SearchResult[] = [
        {
          title: 'High Score',
          section: 'protocols',
          content: 'HTTP protocol content',
          excerpt: 'Excerpt',
          relevance: 95,
          path: 'high.md',
        },
      ];

      vi.mocked(mockDocService.search)
        .mockReturnValueOnce(mockResults1)
        .mockReturnValueOnce(mockResults2);

      const results = await ragService.multiQuerySearch(['low query', 'http protocol']);

      expect(results[0].semanticScore).toBeGreaterThan(results[1]?.semanticScore || 0);
    });

    it('should respect limit option', async () => {
      const mockResults = Array.from({ length: 10 }, (_, i) => ({
        title: `Doc ${i}`,
        section: 'protocols',
        content: 'Content',
        excerpt: 'Excerpt',
        relevance: 80,
        path: `doc${i}.md`,
      }));

      vi.mocked(mockDocService.search)
        .mockReturnValueOnce(mockResults.slice(0, 5))
        .mockReturnValueOnce(mockResults.slice(5, 10));

      const results = await ragService.multiQuerySearch(['query 1', 'query 2'], { limit: 5 });

      expect(results.length).toBeLessThanOrEqual(5);
    });
  });

  describe('Section-specific Search', () => {
    it('should pass section filter to documentation service', async () => {
      vi.mocked(mockDocService.search).mockReturnValue([]);

      await ragService.search('test query', { section: 'protocols' });

      expect(mockDocService.search).toHaveBeenCalledWith(
        expect.any(String),
        'protocols',
        expect.any(Number),
        expect.any(Number)
      );
    });

    it('should boost protocol section for protocol queries', async () => {
      const mockResults: SearchResult[] = [
        {
          title: 'Protocol Doc',
          section: 'protocols',
          content: 'Protocol content',
          excerpt: 'Protocol excerpt',
          relevance: 60,
          path: 'protocols/doc.md',
        },
      ];

      vi.mocked(mockDocService.search).mockReturnValue(mockResults);

      const results = await ragService.search('how to implement protocol');

      expect(results[0].semanticScore).toBeGreaterThan(60);
      expect(results[0].matchReasons.some(r => r.includes('Protocol section'))).toBe(true);
    });
  });

  describe('Edge Cases', () => {
    it('should handle single-word queries', async () => {
      vi.mocked(mockDocService.search).mockReturnValue([]);

      const results = await ragService.search('http');

      expect(results).toBeDefined();
      expect(results).toBeInstanceOf(Array);
    });

    it('should handle very long queries', async () => {
      const longQuery = 'how do I implement authentication with api keys for http protocol using body template and headers'.repeat(5);
      
      vi.mocked(mockDocService.search).mockReturnValue([]);

      const results = await ragService.search(longQuery);

      expect(results).toBeDefined();
    });

    it('should handle special characters in queries', async () => {
      vi.mocked(mockDocService.search).mockReturnValue([]);

      const results = await ragService.search('${variable} syntax');

      expect(results).toBeDefined();
    });

    it('should handle queries with no matches', async () => {
      vi.mocked(mockDocService.search).mockReturnValue([]);

      const results = await ragService.search('zzz-nonexistent-topic-xyz');

      expect(results).toHaveLength(0);
    });
  });
});

