import express from 'express';
import { createChatCompletionStream } from '../services/minimaxClient.js';
import { resolveChatWithSkills, runAgentLoop } from '../services/agentService.js';
import { getSkillToolDefinitions } from '../services/skillService.js';

const router = express.Router();

function normalizeError(error) {
  const status = error.status || error.response?.status || 500;
  const message = error?.response?.data?.error?.message || error?.response?.data?.base_resp?.status_msg || error?.error?.message || error.message || 'Unexpected server error';
  return { status, message };
}

function forwardModelStream(res, upstream) {
  return new Promise((resolve, reject) => {
    let buffer = '';
    let finalMessageSent = false;

    upstream.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      lines.forEach((line) => {
        const trimmed = line.trim();

        if (!trimmed.startsWith('data:')) {
          return;
        }

        const payload = trimmed.slice(5).trim();

        if (!payload || payload === '[DONE]') {
          return;
        }

        const parsed = JSON.parse(payload);
        const delta = parsed.choices?.[0]?.delta;
        const message = parsed.choices?.[0]?.message;
        const finishReason = parsed.choices?.[0]?.finish_reason || null;

        if (delta?.content) {
          res.write(`data: ${JSON.stringify({ type: 'token', content: delta.content })}\n\n`);
        }

        if (!delta?.content && message?.content && !finalMessageSent) {
          finalMessageSent = true;
          res.write(`data: ${JSON.stringify({ type: 'token', content: message.content })}\n\n`);
        }

        if (finishReason) {
          res.write(`data: ${JSON.stringify({ type: 'done', finishReason })}\n\n`);
        }
      });
    });

    upstream.on('end', resolve);
    upstream.on('error', reject);
  });
}

function writeSse(res, payload) {
  res.write(`data: ${JSON.stringify(payload)}\n\n`);
}

function createStreamHooks(res) {
  return {
    onToolCall: ({ name, arguments: args }) => {
      writeSse(res, { type: 'skill_start', skill: name, arguments: args });
    },
    onToolResult: ({ name, result }) => {
      writeSse(res, { type: 'skill_result', skill: name, result });
    }
  };
}

async function streamAgentResponse(res, body) {
  const prepared = await runAgentLoop(body, createStreamHooks(res));

  prepared.skills.forEach((skill) => {
    writeSse(res, { type: 'skill', skill });
  });

  const upstream = await createChatCompletionStream({
    ...body,
    messages: prepared.messages,
    tools: getSkillToolDefinitions(),
    reasoning_split: true
  });

  await forwardModelStream(res, upstream);
  writeSse(res, { type: 'end' });
  res.end();
}

router.post('/chat', async (req, res) => {
  try {
    const result = await resolveChatWithSkills(req.body);
    const completion = result.completion;

    res.json({
      model: completion.model,
      content: result.content,
      skills: result.skills,
      usage: completion.usage || null,
      raw: completion
    });
  } catch (error) {
    const normalized = normalizeError(error);
    res.status(normalized.status).json({ error: normalized.message });
  }
});

router.post('/chat/stream', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');

  try {
    await streamAgentResponse(res, req.body);
  } catch (error) {
    const normalized = normalizeError(error);
    writeSse(res, { type: 'error', error: normalized.message });
    res.end();
  }
});

export default router;
