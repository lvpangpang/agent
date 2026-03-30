import axios from 'axios';
import { env, hasRequiredEnv } from '../config/env.js';

const RETRYABLE_STATUS_CODES = new Set([408, 409, 429, 500, 502, 503, 504, 520]);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function shouldRetry(error) {
  const status = error.response?.status;

  if (status && RETRYABLE_STATUS_CODES.has(status)) {
    return true;
  }

  return ['ECONNRESET', 'ETIMEDOUT', 'ECONNABORTED'].includes(error.code);
}

async function requestWithRetry(config, maxRetries = 2) {
  let attempt = 0;

  while (true) {
    try {
      return await axios(config);
    } catch (error) {
      if (attempt >= maxRetries || !shouldRetry(error)) {
        throw error;
      }

      attempt += 1;
      await sleep(400 * attempt);
    }
  }
}

function getHeaders() {
  if (!hasRequiredEnv()) {
    throw new Error('MINIMAX_API_KEY is missing');
  }

  return {
    Authorization: `Bearer ${env.minimaxApiKey}`,
    'Content-Type': 'application/json'
  };
}

function buildPayload(body = {}) {
  const payload = {
    model: body.model || env.minimaxModel,
    messages: Array.isArray(body.messages) ? body.messages : [],
    temperature: typeof body.temperature === 'number' ? body.temperature : 1,
    stream: Boolean(body.stream)
  };

  if (Array.isArray(body.tools) && body.tools.length > 0) {
    payload.tools = body.tools;
  }

  if (body.tool_choice) {
    payload.tool_choice = body.tool_choice;
  }

  if (typeof body.reasoning_split === 'boolean') {
    payload.reasoning_split = body.reasoning_split;
  }

  return payload;
}

export async function createChatCompletion(body) {
  const payload = buildPayload(body);
  const response = await requestWithRetry({
    method: 'post',
    url: `${env.minimaxBaseUrl}/chat/completions`,
    data: payload,
    headers: getHeaders(),
    timeout: 120000
  });

  return response.data;
}

export async function createChatCompletionStream(body) {
  const payload = buildPayload({ ...body, stream: true });
  const response = await requestWithRetry({
    method: 'post',
    url: `${env.minimaxBaseUrl}/chat/completions`,
    data: payload,
    headers: getHeaders(),
    responseType: 'stream',
    timeout: 120000
  });

  return response.data;
}
