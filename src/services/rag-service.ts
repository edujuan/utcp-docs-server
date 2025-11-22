/**
 * RAG (Retrieval-Augmented Generation) Service
 * Provides advanced semantic search over UTCP documentation
 */

import { DocumentationService } from './documentation.js';
import type { SearchResult } from '../types/utcp.js';

export interface RAGSearchOptions {
  limit?: number;
  excerptLength?: number;
  section?: string;
  minRelevance?: number;
}

export interface EnhancedSearchResult extends SearchResult {
  semanticScore: number;
  matchReasons: string[];
}

export class RAGService {
  constructor(private docService: DocumentationService) {}

  /**
   * Enhanced semantic search with query expansion and reranking
   */
  async search(
    question: string,
    options: RAGSearchOptions = {}
  ): Promise<EnhancedSearchResult[]> {
    const {
      limit = 10,
      excerptLength = 2000,
      section,
      minRelevance = 0,
    } = options;

    // Step 1: Expand query with related terms
    const expandStart = Date.now();
    const expandedQuery = this.expandQuery(question);
    console.error(`  ├─ Query expansion: ${Date.now() - expandStart}ms`);

    // Step 2: Search with expanded query
    const searchStart = Date.now();
    const initialResults = await this.docService.search(
      expandedQuery,
      section,
      limit * 1.5, // Search more, then rerank
      excerptLength
    );
    console.error(`  ├─ Document search: ${Date.now() - searchStart}ms (${initialResults.length} results)`);

    // Step 3: Enhance results with semantic scoring
    const enhanceStart = Date.now();
    const enhancedResults = this.enhanceResults(initialResults, question);
    console.error(`  ├─ Result enhancement: ${Date.now() - enhanceStart}ms`);

    // Step 4: Rerank by semantic relevance
    const rerankStart = Date.now();
    const rerankedResults = this.rerankResults(enhancedResults, question);
    console.error(`  ├─ Reranking: ${Date.now() - rerankStart}ms`);

    // Step 5: Filter and limit
    const filtered = rerankedResults
      .filter(r => r.semanticScore >= minRelevance)
      .slice(0, limit);
    
    console.error(`  └─ Final results: ${filtered.length} items`);
    
    return filtered;
  }

  /**
   * Expand query with semantically related terms
   */
  private expandQuery(question: string): string {
    const lowerQuestion = question.toLowerCase();
    const relatedTerms: Set<string> = new Set();

    // Topic-based expansion
    const topicExpansions: Record<string, string[]> = {
      // Authentication
      'auth|token|api.?key|oauth|bearer|credential': [
        'authentication',
        'auth',
        'security',
        'credentials',
        'authorization',
      ],
      // HTTP/REST
      'http|rest|api|endpoint|request|response': [
        'http',
        'protocol',
        'request',
        'response',
        'endpoint',
        'api',
      ],
      // CLI
      'cli|command|shell|terminal|bash': [
        'cli',
        'command',
        'execution',
        'shell',
        'terminal',
      ],
      // Body/Payload
      'body|payload|post|put|request body': [
        'body_template',
        'request body',
        'POST',
        'PUT',
        'payload',
      ],
      // Query parameters
      'query|parameter|url param|get param': [
        'query_params',
        'url',
        'GET',
        'parameters',
      ],
      // Headers
      'header|http header': [
        'headers',
        'http header',
        'request header',
      ],
      // Streaming
      'stream|sse|event|real.?time': [
        'streaming',
        'sse',
        'server-sent events',
        'real-time',
      ],
      // MCP
      'mcp|model context': [
        'mcp',
        'model context protocol',
        'integration',
      ],
      // Validation
      'validate|validation|schema|error': [
        'validation',
        'schema',
        'json schema',
        'validation error',
      ],
      // Tools
      'tool|manual|definition': [
        'tool',
        'tool definition',
        'manual',
        'utcp manual',
      ],
    };

    // Apply expansions
    for (const [pattern, terms] of Object.entries(topicExpansions)) {
      if (lowerQuestion.match(new RegExp(pattern, 'i'))) {
        terms.forEach(term => relatedTerms.add(term));
      }
    }

    // Combine original question with related terms
    return [question, ...Array.from(relatedTerms)].join(' ');
  }

  /**
   * Enhance results with semantic scoring and match reasons
   */
  private enhanceResults(
    results: SearchResult[],
    question: string
  ): EnhancedSearchResult[] {
    return results.map(result => ({
      ...result,
      semanticScore: result.relevance || 0,
      matchReasons: [],
    }));
  }

  /**
   * Rerank results using multiple semantic factors
   */
  private rerankResults(
    results: EnhancedSearchResult[],
    question: string
  ): EnhancedSearchResult[] {
    const lowerQuestion = question.toLowerCase();
    const questionWords = lowerQuestion
      .split(/\s+/)
      .filter(w => w.length > 2);

    return results
      .map(doc => {
        let semanticScore = doc.relevance || 0;
        const matchReasons: string[] = [];
        const docLower = (doc.title + ' ' + doc.content).toLowerCase();

        // Factor 1: Exact question phrase appears (highest signal)
        if (docLower.includes(lowerQuestion)) {
          semanticScore += 100;
          matchReasons.push('Exact phrase match');
        }

        // Factor 2: Title relevance (titles indicate main topics)
        const titleWords = doc.title.toLowerCase().split(/\s+/);
        const titleOverlap = questionWords.filter(w =>
          titleWords.some((tw: string) => tw.includes(w) || w.includes(tw))
        ).length;
        if (titleOverlap > 0) {
          const titleBoost = titleOverlap * 20;
          semanticScore += titleBoost;
          matchReasons.push(`Title match (${titleOverlap} words)`);
        }

        // Factor 3: Word proximity (words appearing close together)
        let proximityScore = 0;
        for (let i = 0; i < questionWords.length - 1; i++) {
          const word1 = questionWords[i];
          const word2 = questionWords[i + 1];
          const idx1 = docLower.indexOf(word1);
          const idx2 = docLower.indexOf(word2);
          if (idx1 !== -1 && idx2 !== -1 && Math.abs(idx2 - idx1) < 100) {
            proximityScore += 15;
          }
        }
        if (proximityScore > 0) {
          semanticScore += proximityScore;
          matchReasons.push('Word proximity');
        }

        // Factor 4: Section relevance
        if (doc.section === 'protocols' && lowerQuestion.includes('protocol')) {
          semanticScore += 20;
          matchReasons.push('Protocol section match');
        }
        if (doc.section === 'guides' && lowerQuestion.match(/how|guide|tutorial|implement/)) {
          semanticScore += 20;
          matchReasons.push('Guide section match');
        }
        if (doc.section === 'api' && lowerQuestion.match(/field|property|type|interface/)) {
          semanticScore += 15;
          matchReasons.push('API section match');
        }

        // Factor 5: Code examples (if question asks for examples)
        if (lowerQuestion.match(/example|show|demo/) && doc.content.includes('```')) {
          semanticScore += 25;
          matchReasons.push('Contains code examples');
        }

        // Factor 6: Technical term density
        const technicalTerms = [
          'body_template',
          'query_params',
          'call_template_type',
          'http_method',
          'auth_type',
          'tool_call_template',
          'inputs',
          'manual_version',
          'utcp_version',
        ];
        const termMatches = technicalTerms.filter(term =>
          lowerQuestion.includes(term) && docLower.includes(term)
        ).length;
        if (termMatches > 0) {
          semanticScore += termMatches * 30;
          matchReasons.push(`Technical term matches (${termMatches})`);
        }

        // Factor 7: Question type matching
        if (lowerQuestion.startsWith('what is') && doc.title.toLowerCase().includes(questionWords[2])) {
          semanticScore += 35;
          matchReasons.push('Definition match');
        }
        if (lowerQuestion.match(/how to|how do i/) && doc.content.includes('```')) {
          semanticScore += 30;
          matchReasons.push('How-to with examples');
        }

        return {
          ...doc,
          semanticScore,
          matchReasons,
        };
      })
      .sort((a, b) => b.semanticScore - a.semanticScore);
  }

  /**
   * Get related documents based on a seed document
   */
  async getRelatedDocs(
    seedDoc: SearchResult,
    limit: number = 5
  ): Promise<EnhancedSearchResult[]> {
    // Extract key concepts from seed document
    const concepts = this.extractKeyConcepts(seedDoc);
    
    // Search for related documents
    const relatedQuery = concepts.join(' ');
    const results = await this.search(relatedQuery, { limit: limit + 1 });
    
    // Filter out the seed document itself
    return results.filter(r => r.path !== seedDoc.path).slice(0, limit);
  }

  /**
   * Extract key concepts from a document
   */
  private extractKeyConcepts(doc: SearchResult): string[] {
    const concepts: string[] = [];
    
    // Extract from title
    concepts.push(...doc.title.split(/\s+/).filter(w => w.length > 3));
    
    // Extract technical terms from content
    const technicalPattern = /\b[a-z_]+_[a-z_]+\b|call_template_type|http_method|auth_type/gi;
    const matches = doc.content.match(technicalPattern) || [];
    concepts.push(...matches.slice(0, 10)); // Limit to top 10
    
    return [...new Set(concepts)]; // Deduplicate
  }

  /**
   * Search across multiple queries and combine results
   */
  async multiQuerySearch(
    queries: string[],
    options: RAGSearchOptions = {}
  ): Promise<EnhancedSearchResult[]> {
    const allResults = await Promise.all(
      queries.map(q => this.search(q, { ...options, limit: 5 }))
    );

    // Flatten and deduplicate by path
    const resultMap = new Map<string, EnhancedSearchResult>();
    for (const results of allResults) {
      for (const result of results) {
        const existing = resultMap.get(result.path);
        if (!existing || result.semanticScore > existing.semanticScore) {
          resultMap.set(result.path, result);
        }
      }
    }

    // Sort by score and return
    return Array.from(resultMap.values())
      .sort((a, b) => b.semanticScore - a.semanticScore)
      .slice(0, options.limit || 10);
  }
}

