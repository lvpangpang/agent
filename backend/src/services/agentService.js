import { createChatCompletion } from './minimaxClient.js';
import { getSkillToolDefinitions, runSkillTool } from './skillService.js';

const TOOL_ROUTING_SYSTEM_PROMPT = {
  role: 'system',
  content: 'Use the available tools whenever they are a direct match for the user request. For questions about Chinese ethnic groups or ethnicity counts, including short queries like "多少民族", "民族数量", or "民族列表", prefer calling get_china_ethnic_groups before answering.'
};

function buildAgentMessages(inputMessages = []) {
  const messages = Array.isArray(inputMessages) ? [...inputMessages] : [];
  const firstSystemIndex = messages.findIndex((message) => message?.role === 'system');

  if (firstSystemIndex === -1) {
    return [TOOL_ROUTING_SYSTEM_PROMPT, ...messages];
  }

  const nextMessages = [...messages];
  const originalSystem = nextMessages[firstSystemIndex];

  nextMessages[firstSystemIndex] = {
    ...originalSystem,
    content: `${originalSystem.content}\n\n${TOOL_ROUTING_SYSTEM_PROMPT.content}`
  };

  return nextMessages.filter((message, index) => message?.role !== 'system' || index === firstSystemIndex);
}

function buildToolResultMessage(toolCallId, result) {
  return {
    role: 'tool',
    tool_call_id: toolCallId,
    content: JSON.stringify(result, null, 2)
  };
}

function buildAssistantMessage(message) {
  return {
    role: message.role,
    content: message.content,
    tool_calls: message.tool_calls,
    reasoning_details: message.reasoning_details
  };
}

export async function resolveChatWithSkills(body) {
  const prepared = await prepareAgentMessages(body);

  return {
    completion: prepared.completion,
    content: prepared.finalAssistantMessage?.content || '',
    skills: prepared.skills
  };
}

export async function runAgentLoop(body, hooks = {}) {
  return prepareAgentMessages(body, hooks);
}

export async function prepareAgentMessages(body, hooks = {}) {
  const tools = getSkillToolDefinitions();
  const messages = buildAgentMessages(body.messages);
  const executedSkills = [];
  let latestCompletion = null;

  for (let round = 0; round < 5; round += 1) {
    latestCompletion = await createChatCompletion({
      ...body,
      messages,
      tools,
      reasoning_split: true
    });

    const assistantMessage = latestCompletion.choices?.[0]?.message;
    const toolCalls = assistantMessage?.tool_calls || [];

    if (!toolCalls.length) {
      return {
        messages,
        completion: latestCompletion,
        finalAssistantMessage: assistantMessage,
        skills: executedSkills
      };
    }

    messages.push(buildAssistantMessage(assistantMessage));

    for (const toolCall of toolCalls) {
      const args = JSON.parse(toolCall.function?.arguments || '{}');
      if (hooks.onToolCall) {
        await hooks.onToolCall({
          id: toolCall.id,
          name: toolCall.function?.name,
          arguments: args
        });
      }

      const result = runSkillTool(toolCall.function?.name, args);

      executedSkills.push(toolCall.function?.name);
      messages.push(buildToolResultMessage(toolCall.id, result));

      if (hooks.onToolResult) {
        await hooks.onToolResult({
          id: toolCall.id,
          name: toolCall.function?.name,
          result
        });
      }
    }
  }

  throw new Error('Skill loop exceeded maximum rounds');
}
