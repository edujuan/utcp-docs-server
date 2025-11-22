/**
 * Documentation Service Tests
 * Comprehensive test suite for DocumentationService
 */

import { describe, it, expect, beforeAll } from 'vitest';
import { DocumentationService } from '../../src/services/documentation.js';
import { SearchResult } from '../../src/types/utcp.js';

describe('DocumentationService', () => {
  let docService: DocumentationService;

  beforeAll(async () => {
    // Initialize with the actual documentation path
    docService = new DocumentationService('.');
    await docService.initialize();
  });

  describe('Initialization', () => {
    it('should load documentation successfully', () => {
      // Service should be initialized without errors
      expect(docService).toBeDefined();
    });

    it('should load multiple documentation sections', () => {
      const sections = docService.getAllSections();
      expect(sections.length).toBeGreaterThan(0);
    });

    it('should have expected sections', () => {
      const sections = docService.getAllSections();
      expect(sections).toContain('protocols');
      expect(sections).toContain('guides');
    });
  });

  describe('Search Functionality', () => {
    describe('Basic Search', () => {
      it('should return results for valid query', () => {
        const results = docService.search('http', undefined, 5);
        expect(results.length).toBeGreaterThan(0);
      });

      it('should return empty array for non-existent query', () => {
        const results = docService.search('xyzabc123notfound', undefined, 5);
        expect(results).toEqual([]);
      });

      it('should limit results to specified amount', () => {
        const limit = 3;
        const results = docService.search('protocol', undefined, limit);
        expect(results.length).toBeLessThanOrEqual(limit);
      });

      it('should return results with required fields', () => {
        const results = docService.search('authentication', undefined, 1);
        expect(results.length).toBeGreaterThan(0);
        
        const result = results[0];
        expect(result).toHaveProperty('title');
        expect(result).toHaveProperty('section');
        expect(result).toHaveProperty('content');
        expect(result).toHaveProperty('excerpt');
        expect(result).toHaveProperty('relevance');
        expect(result).toHaveProperty('path');
      });
    });

    describe('Section Filtering', () => {
      it('should filter by protocols section', () => {
        const results = docService.search('http', 'protocols', 10);
        results.forEach(result => {
          expect(result.section).toBe('protocols');
        });
      });

      it('should filter by guides section', () => {
        const results = docService.search('security', 'guides', 10);
        results.forEach(result => {
          expect(result.section).toBe('guides');
        });
      });

      it('should return more results without section filter', () => {
        const withFilter = docService.search('tool', 'protocols', 10);
        const withoutFilter = docService.search('tool', undefined, 10);
        
        expect(withoutFilter.length).toBeGreaterThanOrEqual(withFilter.length);
      });
    });

    describe('Relevance Scoring', () => {
      it('should rank results by relevance', () => {
        const results = docService.search('authentication', undefined, 5);
        
        if (results.length > 1) {
          for (let i = 0; i < results.length - 1; i++) {
            expect(results[i].relevance).toBeGreaterThanOrEqual(results[i + 1].relevance);
          }
        }
      });

      it('should give higher relevance to exact phrase matches', () => {
        const results = docService.search('body_template', undefined, 10);
        
        if (results.length > 0) {
          const topResult = results[0];
          expect(topResult.relevance).toBeGreaterThan(0);
          expect(topResult.content.toLowerCase()).toContain('body_template');
        }
      });

      it('should give higher relevance to title matches', () => {
        const results = docService.search('http', undefined, 10);
        
        if (results.length > 0) {
          const topResult = results[0];
          expect(topResult.title.toLowerCase()).toContain('http');
        }
      });
    });

    describe('Excerpt Generation', () => {
      it('should generate excerpts of appropriate length', () => {
        const excerptLength = 500;
        const results = docService.search('authentication', undefined, 5, excerptLength);
        
        results.forEach(result => {
          expect(result.excerpt.length).toBeLessThanOrEqual(excerptLength + 10); // Allow for "..." suffix
        });
      });

      it('should support different excerpt lengths', () => {
        const shortExcerpt = 200;
        const longExcerpt = 1500;
        
        const shortResults = docService.search('http', undefined, 1, shortExcerpt);
        const longResults = docService.search('http', undefined, 1, longExcerpt);
        
        if (shortResults.length > 0 && longResults.length > 0) {
          expect(longResults[0].excerpt.length).toBeGreaterThan(shortResults[0].excerpt.length);
        }
      });

      it('should include relevant content in excerpts', () => {
        const results = docService.search('api_key', undefined, 3, 700);
        
        results.forEach(result => {
          const excerptLower = result.excerpt.toLowerCase();
          const queryWords = ['api', 'key'];
          const hasRelevantContent = queryWords.some(word => excerptLower.includes(word));
          expect(hasRelevantContent).toBe(true);
        });
      });
    });

    describe('Technical Term Search', () => {
      it('should find snake_case terms', () => {
        const results = docService.search('auth_type', undefined, 5);
        expect(results.length).toBeGreaterThan(0);
      });

      it('should find HTTP-related terms', () => {
        const results = docService.search('http_method', undefined, 5);
        expect(results.length).toBeGreaterThan(0);
      });

      it('should find protocol types', () => {
        const results = docService.search('call_template_type', undefined, 5);
        expect(results.length).toBeGreaterThan(0);
      });
    });

    describe('Multi-word Queries', () => {
      it('should handle multi-word queries', () => {
        const results = docService.search('http authentication', undefined, 5);
        expect(results.length).toBeGreaterThan(0);
      });

      it('should match all words in multi-word query', () => {
        const results = docService.search('bearer token', undefined, 5);
        
        results.forEach(result => {
          const contentLower = result.content.toLowerCase();
          expect(
            contentLower.includes('bearer') || contentLower.includes('token')
          ).toBe(true);
        });
      });
    });
  });

  describe('Topic Search', () => {
    it('should search by authentication topic', () => {
      const results = docService.searchByTopic('authentication');
      expect(results.length).toBeGreaterThan(0);
    });

    it('should search by http topic', () => {
      const results = docService.searchByTopic('http');
      expect(results.length).toBeGreaterThan(0);
    });

    it('should search by cli topic', () => {
      const results = docService.searchByTopic('cli');
      expect(results.length).toBeGreaterThan(0);
    });

    it('should search by mcp topic', () => {
      const results = docService.searchByTopic('mcp');
      expect(results.length).toBeGreaterThan(0);
    });

    it('should handle unknown topics gracefully', () => {
      const results = docService.searchByTopic('unknown-topic-xyz');
      expect(Array.isArray(results)).toBe(true);
    });
  });

  describe('Related Documentation', () => {
    it('should return related documents for HTTP', () => {
      const results = docService.search('http', undefined, 1);
      
      if (results.length > 0) {
        const related = docService.getRelatedDocs(results[0].path, 3);
        expect(related.length).toBeGreaterThan(0);
        expect(related.length).toBeLessThanOrEqual(3);
      }
    });

    it('should not return the same document in related docs', () => {
      const results = docService.search('authentication', undefined, 1);
      
      if (results.length > 0) {
        const originalPath = results[0].path;
        const related = docService.getRelatedDocs(originalPath, 5);
        
        related.forEach(doc => {
          expect(doc.path).not.toBe(originalPath);
        });
      }
    });

    it('should return related docs with relevant content', () => {
      const results = docService.search('http', undefined, 1);
      
      if (results.length > 0) {
        const related = docService.getRelatedDocs(results[0].path, 3);
        
        related.forEach(doc => {
          expect(doc).toHaveProperty('title');
          expect(doc).toHaveProperty('excerpt');
          expect(doc.excerpt.length).toBeGreaterThan(0);
        });
      }
    });
  });

  describe('Document Retrieval', () => {
    it('should get full documentation', () => {
      const fullDocs = docService.getFullDocumentation();
      expect(fullDocs).toBeDefined();
      expect(fullDocs.length).toBeGreaterThan(1000); // Should be substantial
    });

    it('should get document by path', () => {
      const results = docService.search('http', undefined, 1);
      
      if (results.length > 0) {
        const path = results[0].path;
        const doc = docService.getDocumentByPath(path);
        
        expect(doc).toBeDefined();
        expect(doc?.path).toBe(path);
      }
    });

    it('should return undefined for non-existent path', () => {
      const doc = docService.getDocumentByPath('non/existent/path.md');
      expect(doc).toBeUndefined();
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty query gracefully', () => {
      const results = docService.search('', undefined, 5);
      expect(Array.isArray(results)).toBe(true);
    });

    it('should handle very long queries', () => {
      const longQuery = 'authentication authorization http bearer token api key oauth2 '.repeat(10);
      const results = docService.search(longQuery, undefined, 5);
      expect(Array.isArray(results)).toBe(true);
    });

    it('should handle special characters in query', () => {
      const results = docService.search('body_template ${input}', undefined, 5);
      expect(Array.isArray(results)).toBe(true);
    });

    it('should handle case-insensitive search', () => {
      const lowerResults = docService.search('http', undefined, 5);
      const upperResults = docService.search('HTTP', undefined, 5);
      const mixedResults = docService.search('HtTp', undefined, 5);
      
      expect(lowerResults.length).toBeGreaterThan(0);
      expect(upperResults.length).toBeGreaterThan(0);
      expect(mixedResults.length).toBeGreaterThan(0);
    });

    it('should handle zero limit', () => {
      const results = docService.search('http', undefined, 0);
      expect(results).toEqual([]);
    });

    it('should handle negative limit', () => {
      const results = docService.search('http', undefined, -1);
      expect(results).toEqual([]);
    });

    it('should handle very small excerpt length', () => {
      const results = docService.search('http', undefined, 1, 50);
      
      if (results.length > 0) {
        expect(results[0].excerpt.length).toBeLessThanOrEqual(100);
      }
    });
  });

  describe('Performance', () => {
    it('should search efficiently with large limit', () => {
      const start = Date.now();
      const results = docService.search('protocol', undefined, 50);
      const duration = Date.now() - start;
      
      expect(duration).toBeLessThan(1000); // Should complete in < 1 second
      expect(Array.isArray(results)).toBe(true);
    });

    it('should handle multiple concurrent searches', async () => {
      const searches = [
        docService.search('http', undefined, 5),
        docService.search('cli', undefined, 5),
        docService.search('authentication', undefined, 5),
        docService.search('mcp', undefined, 5),
      ];
      
      const results = await Promise.all(searches);
      
      expect(results).toHaveLength(4);
      results.forEach(result => {
        expect(Array.isArray(result)).toBe(true);
      });
    });
  });

  describe('Content Quality', () => {
    it('should not include empty excerpts', () => {
      const results = docService.search('authentication', undefined, 10);
      
      results.forEach(result => {
        expect(result.excerpt.trim().length).toBeGreaterThan(0);
      });
    });

    it('should not include separator lines in excerpts', () => {
      const results = docService.search('http', undefined, 10);
      
      results.forEach(result => {
        expect(result.excerpt).not.toMatch(/^===+$/);
        expect(result.excerpt).not.toContain('\n===\n');
      });
    });

    it('should provide meaningful excerpts', () => {
      const results = docService.search('body_template', undefined, 5);
      
      results.forEach(result => {
        // Excerpt should contain more than just the title
        expect(result.excerpt.length).toBeGreaterThan(result.title.length + 20);
      });
    });
  });
});

