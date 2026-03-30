async function handleJson(response) {
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'Request failed');
  }

  return data;
}

export async function sendChat(payload) {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  return handleJson(response);
}

export async function sendChatStream(payload, handlers) {
  const response = await fetch('/api/chat/stream', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok || !response.body) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || 'Stream request failed');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();

    if (done) {
      break;
    }

    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split('\n\n');
    buffer = events.pop() || '';

    events.forEach((eventText) => {
      const dataLine = eventText
        .split('\n')
        .find((line) => line.startsWith('data: '));

      if (!dataLine) {
        return;
      }

      const event = JSON.parse(dataLine.slice(6));

      if (event.type === 'token' && handlers.onToken) {
        handlers.onToken(event.content);
      }

      if (event.type === 'skill' && handlers.onSkill) {
        handlers.onSkill(event.skill);
      }

      if (event.type === 'skill_start' && handlers.onSkillStart) {
        handlers.onSkillStart(event);
      }

      if (event.type === 'skill_result' && handlers.onSkillResult) {
        handlers.onSkillResult(event);
      }

      if (event.type === 'error' && handlers.onError) {
        handlers.onError(event.error);
      }

      if ((event.type === 'done' || event.type === 'end') && handlers.onDone) {
        handlers.onDone(event);
      }
    });
  }
}
