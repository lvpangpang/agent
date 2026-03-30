<template>
  <div class="app-shell">
    <aside class="sidebar">
      <div>
        <p class="eyebrow">MiniMax Agent</p>
      </div>

      <div class="panel status-panel">
        <div class="status-row">
          <span>模型</span>
          <strong>{{ model }}</strong>
        </div>
        <div class="status-row">
          <span>后端状态</span>
          <strong :class="health.ok ? 'ok' : 'warn'">
            {{ health.ok ? '已连接' : '未连接' }}
          </strong>
        </div>
        <div class="status-row">
          <span>最近调用 Skill</span>
          <strong>{{ lastSkill || '无' }}</strong>
        </div>
        <p class="hint">后端负责安全代理 MiniMax API，并把本地 skill 作为 tool 暴露给大模型，由模型决定是否调用。</p>

        <div class="activity-block" v-if="skillLogs.length">
          <p class="activity-title">Skill 日志</p>
          <div v-for="(entry, index) in skillLogs" :key="index" class="activity-item">
            <strong>{{ entry.title }}</strong>
            <pre>{{ entry.detail }}</pre>
          </div>
        </div>
      </div>
    </aside>

    <main class="workspace">
      <section class="messages panel">
        <div ref="messageList" class="messages-scroll">
        <div v-if="messages.length === 0" class="empty-state">
          <h2>开始一段对话</h2>
          <p>当前项目已接入 MiniMax-M2.7，支持普通消息、流式输出和模型驱动的本地 skill 调用。</p>
        </div>

        <div v-for="(message, index) in messages" :key="index" class="message" :class="message.role">
          <div class="message-role">{{ message.role === 'user' ? '你' : '助手' }}</div>
          <div v-if="message.role === 'assistant' && message.pending && !message.content" class="message-loading">
            <span>思考中</span>
            <span class="loading-dots">
              <i></i>
              <i></i>
              <i></i>
            </span>
          </div>
          <pre v-else class="message-content">{{ message.content }}</pre>
        </div>
        </div>
      </section>

      <section class="composer panel">
        <label class="composer-label" for="prompt">输入消息</label>
        <textarea
          id="prompt"
          ref="promptInput"
          v-model.trim="prompt"
          class="composer-input"
          placeholder="比如：帮我设计一个 Vue + Express AI Agent 的基础架构"
          :disabled="isLoading"
          @input="resizeTextarea"
          @keydown.enter.exact.prevent="submit"
        />

        <div class="composer-actions">
          <button class="ghost" type="button" @click="clearMessages" :disabled="isLoading || messages.length === 0">
            清空会话
          </button>
          <button class="primary" type="button" @click="submit" :disabled="isLoading || !prompt">
            {{ isLoading ? '生成中...' : '发送' }}
          </button>
        </div>

        <p v-if="error" class="error-text">{{ error }}</p>
      </section>
    </main>
  </div>
</template>

<script>
import { sendChatStream } from './api/chat';

export default {
  name: 'App',
  data() {
    return {
      health: {
        ok: false
      },
      model: 'MiniMax-M2.7',
      prompt: '',
      messages: [],
      lastSkill: '',
      skillLogs: [],
      isLoading: false,
      error: ''
    };
  },
  mounted() {
    this.loadHealth();
    this.$nextTick(() => {
      this.resizeTextarea();
    });
  },
  methods: {
    async loadHealth() {
      try {
        const response = await fetch('/api/health');
        const data = await response.json();
        this.health = data;
        this.model = data.model || this.model;
      } catch (error) {
        this.error = '无法连接后端服务';
      }
    },
    clearMessages() {
      this.messages = [];
      this.lastSkill = '';
      this.skillLogs = [];
      this.error = '';
      this.$nextTick(() => {
        this.scrollToBottom();
        this.resizeTextarea();
      });
    },
    resizeTextarea() {
      const input = this.$refs.promptInput;

      if (!input) {
        return;
      }

      input.style.height = 'auto';
      input.style.height = `${Math.min(input.scrollHeight, 240)}px`;
    },
    scrollToBottom() {
      const list = this.$refs.messageList;

      if (!list) {
        return;
      }

      list.scrollTop = list.scrollHeight;
    },
    async submit() {
      if (!this.prompt || this.isLoading) {
        return;
      }

      this.error = '';
      this.skillLogs = [];
      const userMessage = { role: 'user', content: this.prompt };
      const assistantMessage = { role: 'assistant', content: '', pending: true };

      const requestMessages = [
        {
          role: 'system',
          content: 'You are a helpful AI engineering assistant.'
        },
        ...this.messages,
        userMessage
      ].map((message) => ({
        role: message.role,
        content: message.content
      }));

      this.messages.push(userMessage);
      this.messages.push(assistantMessage);

      this.prompt = '';
      this.isLoading = true;
      this.$nextTick(() => {
        this.resizeTextarea();
        this.scrollToBottom();
      });

      try {
        await sendChatStream(
          {
            model: this.model,
            messages: requestMessages,
            temperature: 0.7
          },
          {
            onToken: (token) => {
              assistantMessage.pending = false;
              assistantMessage.content += token;
              this.$nextTick(() => {
                this.scrollToBottom();
              });
            },
            onSkill: (skill) => {
              this.lastSkill = skill;
            },
            onSkillStart: ({ skill, arguments: args }) => {
              this.lastSkill = skill;
              this.skillLogs.push({
                title: `调用 ${skill}`,
                detail: JSON.stringify(args || {}, null, 2)
              });
            },
            onSkillResult: ({ skill, result }) => {
              this.skillLogs.push({
                title: `${skill} 返回结果`,
                detail: JSON.stringify(result || {}, null, 2)
              });
            },
            onError: (message) => {
              this.error = message;
            },
            onDone: () => {
              assistantMessage.pending = false;
              this.isLoading = false;
            }
          }
        );
      } catch (error) {
        this.error = error.message || '请求失败';
        this.messages.pop();
      } finally {
        this.isLoading = false;
        this.$nextTick(() => {
          this.scrollToBottom();
        });
      }
    }
  }
};
</script>

<style>
* {
  box-sizing: border-box;
}

body {
  margin: 0;
  font-family: Inter, "PingFang SC", "Microsoft YaHei", sans-serif;
  background: #0b1020;
  color: #f3f6ff;
  font-size: 17px;
}

button,
textarea {
  font: inherit;
}

.app-shell {
  min-height: 100vh;
  display: grid;
  grid-template-columns: 260px 1fr;
  background:
    radial-gradient(circle at top left, rgba(91, 110, 255, 0.2), transparent 35%),
    radial-gradient(circle at bottom right, rgba(46, 189, 133, 0.12), transparent 30%),
    #0b1020;
}

.sidebar {
  padding: 28px 12px;
  border-right: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 18px;
  height: 100vh;
  overflow: hidden;
}

.workspace {
  padding: 24px;
  display: grid;
  grid-template-rows: 1fr auto;
  gap: 20px;
  height: 100vh;
  overflow: hidden;
}

.panel {
  background: rgba(10, 16, 33, 0.78);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 18px;
  backdrop-filter: blur(16px);
}

.eyebrow {
  margin: 0 0 8px;
  color: #8ea0ff;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  font-size: 13px;
}

h1 {
  margin: 0;
  font-size: 36px;
  line-height: 1.2;
}

.status-panel {
  padding: 18px;
  flex: 1;
  min-height: 0;
  overflow: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(142, 160, 255, 0.55) rgba(255, 255, 255, 0.05);
}

.status-panel::-webkit-scrollbar {
  width: 8px;
}

.status-panel::-webkit-scrollbar-track {
  background: rgba(255, 255, 255, 0.05);
  border-radius: 999px;
}

.status-panel::-webkit-scrollbar-thumb {
  background: rgba(142, 160, 255, 0.65);
  border-radius: 999px;
}

.status-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  margin-bottom: 12px;
  font-size: 15px;
}

.status-row span,
.status-row strong {
  min-width: 0;
}

.status-row strong {
  text-align: right;
  overflow-wrap: anywhere;
}

.hint {
  margin: 12px 0 0;
  color: #99a3c7;
  font-size: 15px;
  line-height: 1.6;
}

.activity-block {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}

.activity-title {
  margin: 0 0 10px;
  color: #a8b2d9;
  font-size: 15px;
}

.activity-item {
  padding: 10px 12px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.04);
  margin-bottom: 10px;
}

.activity-item strong {
  display: block;
  margin-bottom: 6px;
  color: #dbe3ff;
  font-size: 14px;
}

.activity-item pre {
  margin: 0;
  color: #99a3c7;
  white-space: pre-wrap;
  word-break: break-word;
  overflow-wrap: anywhere;
  font-size: 13px;
  line-height: 1.6;
}

.ok {
  color: #4ade80;
}

.warn {
  color: #f59e0b;
}

.messages {
  min-height: 0;
}

.messages-scroll {
  height: 100%;
  overflow: auto;
  padding: 20px;
  scrollbar-width: thin;
  scrollbar-color: rgba(142, 160, 255, 0.7) rgba(255, 255, 255, 0.06);
}

.messages-scroll::-webkit-scrollbar {
  width: 10px;
}

.messages-scroll::-webkit-scrollbar-track {
  background: rgba(255, 255, 255, 0.05);
  border-radius: 999px;
}

.messages-scroll::-webkit-scrollbar-thumb {
  background: linear-gradient(180deg, rgba(141, 160, 255, 0.9), rgba(69, 208, 161, 0.85));
  border-radius: 999px;
  border: 2px solid rgba(10, 16, 33, 0.78);
}

.messages-scroll::-webkit-scrollbar-thumb:hover {
  background: linear-gradient(180deg, rgba(166, 179, 255, 0.95), rgba(98, 224, 181, 0.9));
}

.empty-state {
  min-height: 100%;
  display: grid;
  place-content: center;
  text-align: center;
  color: #a8b2d9;
}

.empty-state h2 {
  font-size: 32px;
  margin-bottom: 12px;
}

.empty-state p {
  font-size: 18px;
}

.message {
  max-width: 880px;
  padding: 16px 18px;
  border-radius: 16px;
  margin-bottom: 16px;
}

.message.user {
  margin-left: auto;
  background: rgba(91, 110, 255, 0.18);
}

.message.assistant {
  background: rgba(255, 255, 255, 0.05);
}

.message-role {
  margin-bottom: 8px;
  color: #8ea0ff;
  font-size: 14px;
}

.message-content {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  line-height: 1.8;
  font-size: 18px;
}

.message-loading {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-height: 36px;
  color: #dbe3ff;
  font-size: 18px;
}

.loading-dots {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.loading-dots i {
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: #8ea0ff;
  display: block;
  animation: pulse-dot 1.2s infinite ease-in-out;
}

.loading-dots i:nth-child(2) {
  animation-delay: 0.15s;
}

.loading-dots i:nth-child(3) {
  animation-delay: 0.3s;
}

@keyframes pulse-dot {
  0%,
  80%,
  100% {
    opacity: 0.35;
    transform: translateY(0) scale(0.9);
  }

  40% {
    opacity: 1;
    transform: translateY(-2px) scale(1);
  }
}

.composer {
  padding: 18px;
  position: sticky;
  bottom: 0;
}

.composer-label {
  display: block;
  margin-bottom: 10px;
  color: #a8b2d9;
  font-size: 16px;
}

.composer-input {
  width: 100%;
  min-height: 140px;
  max-height: 240px;
  resize: none;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 14px;
  padding: 14px 16px;
  background: rgba(2, 6, 23, 0.72);
  color: #f3f6ff;
  font-size: 17px;
  line-height: 1.7;
}

.composer-actions {
  margin-top: 16px;
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.primary,
.ghost {
  border: 0;
  border-radius: 999px;
  padding: 12px 18px;
  cursor: pointer;
  font-size: 15px;
}

.primary {
  background: linear-gradient(135deg, #6d7cff, #45d0a1);
  color: #08111e;
  font-weight: 700;
}

.ghost {
  background: rgba(255, 255, 255, 0.06);
  color: #f3f6ff;
}

.primary:disabled,
.ghost:disabled,
.composer-input:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.error-text {
  margin: 14px 0 0;
  color: #fda4af;
  font-size: 15px;
}

@media (max-width: 900px) {
  .app-shell {
    grid-template-columns: 1fr;
  }

  .sidebar {
    border-right: 0;
    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    height: auto;
    overflow: visible;
  }

  .workspace {
    height: auto;
    min-height: calc(100vh - 140px);
  }

  .status-panel {
    overflow: visible;
  }
}
</style>
