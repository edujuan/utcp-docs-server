/**
 * Documentation Service
 * Loads and searches UTCP documentation
 */

import * as fs from 'fs/promises';
import * as path from 'path';
import { SearchResult } from '../types/utcp.js';

interface DocEntry {
  title: string;
  section: string;
  content: string;
  path: string;
  metadata?: Record<string, any>;
}

interface ParsedSection {
  title: string;
  content: string;
  startLine: number;
  endLine: number;
}

export class DocumentationService {
  private docs: DocEntry[] = [];
  private sections: Map<string, ParsedSection[]> = new Map();
  private docsPath: string;
  private llmsContent: string = '';

  constructor(docsPath: string) {
    this.docsPath = docsPath;
  }

  async initialize() {
    await this.loadLlmsTxt();
    await this.parseDocuments();
    console.error(`Loaded ${this.docs.length} documentation sections`);
  }

  private async loadLlmsTxt() {
    try {
      const llmsPath = path.join(this.docsPath, 'llms.txt');
      this.llmsContent = await fs.readFile(llmsPath, 'utf-8');
    } catch (error) {
      console.error('Error loading llms.txt:', error);
      throw error;
    }
  }

  private async parseDocuments() {
    const lines = this.llmsContent.split('\n');
    let currentFile = '';
    let currentSection = '';
    let currentContent: string[] = [];
    let currentTitle = '';

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      // Detect file boundaries
      if (line.startsWith('FILE:')) {
        // Save previous section
        if (currentFile && currentContent.length > 0) {
          this.addDocEntry(currentFile, currentSection, currentTitle, currentContent.join('\n'));
        }

        // Start new file
        currentFile = line.replace('FILE:', '').trim();
        currentSection = this.extractSection(currentFile);
        currentTitle = this.extractTitle(currentFile);
        currentContent = [];
      } else if (line.startsWith('===')) {
        // Skip separator lines
        continue;
      } else {
        currentContent.push(line);
      }
    }

    // Save last section
    if (currentFile && currentContent.length > 0) {
      this.addDocEntry(currentFile, currentSection, currentTitle, currentContent.join('\n'));
    }
  }

  private extractSection(filePath: string): string {
    if (filePath.includes('protocols/')) return 'protocols';
    if (filePath.includes('api/')) return 'api';
    if (filePath.includes('for-tool-providers')) return 'guides';
    if (filePath.includes('implementation')) return 'guides';
    if (filePath.includes('security')) return 'guides';
    return 'introduction';
  }

  private extractTitle(filePath: string): string {
    const parts = filePath.split('/');
    const filename = parts[parts.length - 1];
    return filename.replace('.md', '').replace(/_/g, ' ');
  }

  private addDocEntry(filePath: string, section: string, title: string, content: string) {
    this.docs.push({
      title,
      section,
      content: content.trim(),
      path: filePath,
    });
  }

  search(query: string, section?: string, limit: number = 5, excerptLength: number = 700): SearchResult[] {
    const normalizedQuery = query.toLowerCase();
    const queryWords = normalizedQuery.split(/\s+/).filter(w => w.length > 2);

    let results = this.docs
      .filter(doc => {
        const matchesSection = !section || doc.section === section;
        return matchesSection;
      })
      .map(doc => {
        const titleLower = doc.title.toLowerCase();
        const contentLower = doc.content.toLowerCase();

        // Calculate relevance score
        let score = 0;

        // Exact phrase match (highest priority)
        if (contentLower.includes(normalizedQuery)) {
          score += 150;
        }

        // Exact title match (high score)
        if (titleLower.includes(normalizedQuery)) {
          score += 100;
        }

        // Technical term matching (field names, method names, types)
        // Match snake_case, camelCase, PascalCase identifiers
        const technicalTermPattern = /[a-z_]+_[a-z_]+|[a-z]+[A-Z][a-zA-Z]+|[A-Z][a-z]+[A-Z]/g;
        const contentTerms = doc.content.match(technicalTermPattern) || [];
        for (const word of queryWords) {
          for (const term of contentTerms) {
            if (term.toLowerCase() === word) {
              score += 20; // Boost for exact technical term match
            } else if (term.toLowerCase().includes(word)) {
              score += 10;
            }
          }
        }

        // JSON field name matching (e.g., "body_template", "auth_type")
        const jsonFieldPattern = /"([a-z_]+)":/gi;
        const jsonFields = [...doc.content.matchAll(jsonFieldPattern)].map(m => m[1].toLowerCase());
        for (const word of queryWords) {
          if (jsonFields.includes(word)) {
            score += 30; // High score for JSON field name matches
          }
        }

        // Code block matching (boost content in ```json or ```typescript blocks)
        const codeBlockRegex = /```(?:json|typescript|javascript|python)?\s*([\s\S]*?)```/gi;
        const codeBlocks = [...doc.content.matchAll(codeBlockRegex)];
        for (const block of codeBlocks) {
          const codeContent = block[1].toLowerCase();
          for (const word of queryWords) {
            if (codeContent.includes(word)) {
              score += 15; // Boost for matches in code examples
            }
          }
        }

        // Word matches in title
        for (const word of queryWords) {
          if (titleLower.includes(word)) {
            score += 10;
          }
        }

        // Word matches in content (base scoring)
        for (const word of queryWords) {
          const regex = new RegExp(word, 'gi');
          const matches = contentLower.match(regex);
          if (matches) {
            score += matches.length;
          }
        }

        // Extract relevant excerpt with configurable length
        const excerpt = this.extractExcerpt(doc.content, queryWords, excerptLength);

        return {
          title: doc.title,
          section: doc.section,
          content: doc.content,
          excerpt,
          relevance: score,
          path: doc.path,
        };
      })
      .filter(result => result.relevance > 0)
      .sort((a, b) => b.relevance - a.relevance)
      .slice(0, limit);

    return results;
  }

  private extractExcerpt(content: string, queryWords: string[], maxLength: number = 700): string {
    const lines = content.split('\n');
    
    // Find the most relevant section with context
    let bestStartIdx = 0;
    let bestScore = 0;

    // Score each line and find the best starting point
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.trim().length < 10) continue;
      
      const lineLower = line.toLowerCase();
      let score = 0;
      
      for (const word of queryWords) {
        if (lineLower.includes(word)) {
          score += 2; // Higher weight for exact matches
        }
      }

      // Boost score for headers and important sections
      if (line.startsWith('#') || line.startsWith('**')) {
        score += 1;
      }

      if (score > bestScore) {
        bestScore = score;
        bestStartIdx = i;
      }
    }

    // If we found a relevant section, extract it with surrounding context
    if (bestScore > 0) {
      const contextLines: string[] = [];
      let currentLength = 0;
      
      // Start from the best line and include surrounding lines for context
      for (let i = Math.max(0, bestStartIdx - 1); i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line || line.startsWith('===')) continue; // Skip empty lines and separators
        
        const lineLength = line.length + 1; // +1 for newline
        if (currentLength + lineLength > maxLength && contextLines.length > 0) break;
        
        contextLines.push(line);
        currentLength += lineLength;
        
        // Get at least 3-5 lines of context
        if (contextLines.length >= 3 && currentLength > 200) {
          // Check if we should continue for better context
          if (contextLines.length >= 5 || currentLength > 400) break;
        }
      }

      const excerpt = contextLines.join(' ').trim();
      return excerpt.length > maxLength 
        ? excerpt.substring(0, maxLength) + '...' 
        : excerpt;
    }

    // Otherwise, return the first meaningful paragraph with context
    const meaningfulLines: string[] = [];
    let length = 0;
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith('===') && trimmed.length > 10) {
        meaningfulLines.push(trimmed);
        length += trimmed.length + 1;
        if (meaningfulLines.length >= 3 || length > 400) break;
      }
    }
    
    const excerpt = meaningfulLines.join(' ');
    return excerpt.length > maxLength 
      ? excerpt.substring(0, maxLength) + '...' 
      : excerpt;
  }

  getDocument(section: string, title: string): DocEntry | undefined {
    return this.docs.find(
      doc => doc.section === section && doc.title.toLowerCase() === title.toLowerCase()
    );
  }

  getAllSections(): string[] {
    return [...new Set(this.docs.map(doc => doc.section))];
  }

  getDocumentByPath(filePath: string): DocEntry | undefined {
    return this.docs.find(doc => doc.path === filePath);
  }

  getFullDocumentation(): string {
    return this.llmsContent;
  }

  searchByTopic(topic: string): SearchResult[] {
    const topicMap: Record<string, string[]> = {
      'authentication': ['auth', 'api key', 'oauth', 'bearer', 'basic auth'],
      'http': ['http', 'rest', 'api', 'endpoint'],
      'cli': ['command line', 'cli', 'shell', 'terminal'],
      'mcp': ['mcp', 'model context protocol'],
      'validation': ['validate', 'schema', 'json schema'],
      'examples': ['example', 'sample', 'tutorial'],
    };

    const keywords = topicMap[topic.toLowerCase()] || [topic];
    const query = keywords.join(' ');
    
    return this.search(query, undefined, 10);
  }

  /**
   * Get related documentation based on a path or topic
   */
  getRelatedDocs(path: string, limit: number = 3): SearchResult[] {
    const relatedMap: Record<string, string[]> = {
      // Protocol relationships
      'http': ['authentication', 'sse', 'streamable-http', 'openapi'],
      'cli': ['security', 'environment variables', 'input validation'],
      'sse': ['http', 'streaming', 'events'],
      'streamable-http': ['http', 'chunked', 'large responses'],
      'mcp': ['http', 'integration', 'migration'],
      
      // Concept relationships
      'authentication': ['api_key', 'oauth2', 'bearer', 'security'],
      'validation': ['json schema', 'input', 'error handling'],
      'call_template': ['http', 'cli', 'mcp', 'protocol'],
      'manual': ['tools', 'discovery', 'registration'],
      
      // Field relationships
      'body_template': ['http', 'post', 'request body', 'inputs'],
      'auth_type': ['authentication', 'api_key', 'oauth2'],
      'query_params': ['http', 'url parameters', 'get request'],
      'tool_call_template': ['call_template_type', 'protocol', 'http'],
    };

    // Extract key terms from path
    const pathParts = path.toLowerCase().split('/').filter(p => p);
    const fileName = pathParts[pathParts.length - 1]?.replace('.md', '') || '';
    
    // Find related terms
    const relatedTerms: string[] = [];
    for (const [key, related] of Object.entries(relatedMap)) {
      if (fileName.includes(key) || pathParts.some(p => p.includes(key))) {
        relatedTerms.push(...related);
      }
    }

    // If no specific relationships found, use section-based relationships
    if (relatedTerms.length === 0) {
      if (pathParts.includes('protocols')) {
        relatedTerms.push('authentication', 'examples', 'security');
      } else if (pathParts.includes('api')) {
        relatedTerms.push('reference', 'types', 'interfaces');
      } else if (pathParts.includes('guides')) {
        relatedTerms.push('examples', 'best practices', 'implementation');
      }
    }

    // Search for related docs
    const query = [...new Set(relatedTerms)].join(' ');
    return this.search(query, undefined, limit).filter(r => r.path !== path);
  }
}

