/**
 * Best Practices Content
 * UTCP implementation best practices and guidelines
 */

export type BestPracticeTopic = 'naming' | 'authentication' | 'error-handling' | 'testing' | 'general';

export const bestPracticesContent: Record<BestPracticeTopic, string> = {
  naming: `# UTCP Best Practices: Naming Conventions

## Tool Names
- Use **snake_case** (lowercase with underscores)
- Be descriptive: \`get_user_profile\` not \`gup\`
- Include action verb: \`create_\`, \`get_\`, \`update_\`, \`delete_\`
- Avoid abbreviations unless universally understood

## Examples
✅ Good: \`get_current_weather\`, \`create_user_account\`, \`list_repositories\`
❌ Bad: \`GetWeather\`, \`usr_create\`, \`repos\`

## Parameter Names
- Use clear, descriptive names
- Match common API conventions
- Include units when relevant: \`timeout_seconds\`, \`max_results\`
`,

  authentication: `# UTCP Best Practices: Authentication

## API Key Authentication
- Use environment variables: \`\${API_KEY}\`
- Never hardcode credentials
- Specify correct location (header vs query)

## Bearer Tokens
- Prefer bearer tokens for OAuth/JWT
- Include token prefix if required by API

## Best Practices
1. Document authentication requirements clearly
2. Use descriptive variable names
3. Test with actual credentials in .env file
4. Consider token refresh mechanisms for OAuth2
`,

  'error-handling': `# UTCP Best Practices: Error Handling

## Design Principles
1. Provide clear error messages in tool descriptions
2. Document expected HTTP status codes
3. Include error response schemas in outputs
4. Consider retry strategies for transient failures

## Implementation Tips
- Validate inputs before API calls
- Handle network timeouts gracefully
- Log errors for debugging
- Return structured error information
`,

  testing: `# UTCP Best Practices: Testing

## Validation
1. Always validate manuals with \`validate_utcp_manual\`
2. Test with real API endpoints
3. Verify authentication works
4. Check all parameter combinations

## Testing Checklist
- [ ] JSON schema validation passes
- [ ] All required fields present
- [ ] Tool names follow conventions
- [ ] URLs are valid and accessible
- [ ] Authentication credentials work
- [ ] Parameters have descriptions
- [ ] Response formats documented
`,

  general: `# UTCP Best Practices: General Guidelines

## Documentation Quality
- Write clear, detailed tool descriptions
- Include usage examples
- Document all parameters thoroughly
- Specify expected outputs

## Protocol Selection
- **HTTP**: REST APIs, webhooks
- **CLI**: Command-line tools, shell scripts
- **MCP**: Model Context Protocol servers
- **SSE**: Real-time event streams
- **Streamable HTTP**: Long-running requests

## Manual Organization
1. Group related tools together
2. Use consistent naming patterns
3. Include metadata (version, provider)
4. Document rate limits if applicable

## Security
- Use environment variables for secrets
- Never commit credentials
- Validate all inputs
- Consider API rate limits
`,
};

export const getBestPracticesContent = (topic: BestPracticeTopic = 'general'): string => {
  return bestPracticesContent[topic] || bestPracticesContent.general;
};

