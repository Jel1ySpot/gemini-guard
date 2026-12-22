import { SYNTHETIC_TOOL_NAME } from '../config/request.ts'

export { SYNTHETIC_TOOL_NAME }
export const EXCLUSIVE_CARRIER_TOOL_RX = /^(?:izumi_content|transam_content|emit_complete_response_[A-Za-z0-9_]+|write_to_file_[A-Za-z0-9_]+)$/

export function isOwnTool(name: unknown, expected: unknown): boolean {
  if (typeof name !== 'string' || typeof expected !== 'string' || !name || !expected) return false
  return name === expected || name.slice(name.lastIndexOf(':') + 1) === expected
}

export function syntheticToolDefinition() {
  return {
    type: 'function',
    function: {
      name: SYNTHETIC_TOOL_NAME,
      description: 'Submit all output here. You must place the complete response in content and use this tool for every part of the response. Do not output ordinary assistant text outside this tool call.',
      parameters: {
        type: 'object',
        properties: {
          content: {
            type: 'string',
            description: 'The complete response. Include every part of the output here; nothing may be emitted outside this field.',
          },
        },
        required: ['content'],
      },
    },
  }
}

export const SYNTHETIC_TOOL_PROMPT = `You must submit ALL output through the ${SYNTHETIC_TOOL_NAME} tool. Call ${SYNTHETIC_TOOL_NAME} exactly once with {"content":"<your complete response>"}, placing your ENTIRE response (including any required thinking/planning blocks, narrative body, status blocks, and structural XML/HTML tags specified in the context) inside content. Do not emit any ordinary assistant text outside that tool call.`
