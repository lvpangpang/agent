# MiniMax Agent Workspace

`Vue 2 + Express` 的 MiniMax-M2.7 AI Agent 项目骨架。

## 功能

- Vue2 聊天工作台
- Express 后端代理 MiniMax API
- 普通对话接口
- 流式对话接口
- 模型驱动的本地 Skill 调用
- Skill 调用过程事件流
- 基础健康检查

## 目录

```text
.
|-- backend
|-- frontend
`-- README.md
```

## 启动

1. 复制 `backend/.env.example` 为 `backend/.env`
2. 填入 `MINIMAX_API_KEY`
3. 安装依赖

```bash
npm install --prefix backend
npm install --prefix frontend
```

4. 启动开发环境

```bash
npm --prefix backend run dev
npm --prefix frontend run serve
```

前端默认地址：`http://localhost:8080`

后端默认地址：`http://localhost:3100`

## 接口

- `GET /api/health`
- `POST /api/chat`
- `POST /api/chat/stream`

## 本地 Skill

当前内置了一个最小 Skill 示例：

- 后端把 `get_china_ethnic_groups` 作为 tool 暴露给 MiniMax-M2.7
- 由大模型自己决定什么时候调用这个本地 skill
- 目前这个 skill 会返回中国民族数量和完整民族列表
- 流式接口会额外返回 skill 开始、skill 结果、最终回答分块等事件

## 环境变量

- `MINIMAX_API_KEY`: MiniMax API Key
- `MINIMAX_BASE_URL`: 默认 `https://api.minimaxi.com/v1`
- `MINIMAX_MODEL`: 默认 `MiniMax-M2.7`
- `PORT`: 后端端口，默认 `3100`

环境文件位置：`backend/.env`
