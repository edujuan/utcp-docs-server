# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2025-11-22

### Added
- Initial release of UTCP Documentation MCP Server
- Documentation search tool with semantic relevance scoring
- UTCP manual validator with JSON schema validation
- UTCP manual generator for HTTP, CLI, MCP, SSE, and Streamable HTTP protocols
- OpenAPI 3.0 to UTCP converter
- Example UTCP manuals (weather API, GitHub API, database, CLI tools)
- Best practices guide for UTCP implementation
- Complete UTCP v1.0.1 specification documentation (9700+ lines)
- MCP resources for documentation and examples
- Comprehensive test suite with 95%+ coverage
- TypeScript type definitions for all UTCP structures

### Features
- **6 MCP Tools:**
  - `search_utcp_docs` - Search documentation
  - `validate_utcp_manual` - Validate UTCP manuals
  - `generate_utcp_manual` - Generate manual templates
  - `convert_openapi_to_utcp` - Convert OpenAPI specs
  - `get_utcp_examples` - Get example manuals
  - `get_best_practices` - Get implementation guidelines

- **6 MCP Resources:**
  - `utcp://docs/full` - Complete documentation
  - `utcp://docs/introduction` - Introduction
  - `utcp://docs/protocols` - Protocol docs
  - `utcp://examples/weather` - Weather API example
  - `utcp://examples/github` - GitHub API example
  - `utcp://schema/manual` - JSON Schema

### Validation Features
- JSON Schema validation against UTCP v1.0.1 spec
- Snake_case naming convention validation
- URL format validation (with template variable support)
- Duplicate tool name detection
- Required field validation
- Authentication configuration validation
- Warning system for best practices

### Generator Features
- HTTP REST API templates
- CLI command templates
- MCP server templates
- SSE streaming templates
- Streamable HTTP templates
- Authentication configuration (API Key, Bearer, Basic, OAuth2)
- Parameter definition with types, descriptions, and defaults
- Path parameter extraction and conversion

### Converter Features
- OpenAPI 3.0 specification parsing
- Automatic path parameter conversion ({param} → ${param})
- Query parameter mapping
- Request body schema conversion
- Authentication scheme conversion
- Metadata preservation
- Multi-endpoint conversion

### Documentation
- Comprehensive README with examples
- API reference for all tools
- Installation instructions for Claude Desktop and Cursor
- Development setup guide
- Troubleshooting section
- Contributing guidelines

## [Unreleased]

### Planned
- Semantic search with embeddings (optional OpenAI integration)
- Swagger 2.0 support
- GraphQL to UTCP conversion
- Interactive UTCP manual builder
- VS Code extension
- Web-based documentation browser
- UTCP manual linting with auto-fix suggestions
- Integration tests with real APIs
- Performance benchmarks
- Docker container support

---

For more information, see the [README](README.md).

