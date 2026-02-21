# Image-Based Product Search

Upload a furniture photo, optionally refine with a text query, and get ranked product matches from a text-only catalog, powered by Google Gemini Flash.

## Quick Start

### Development

```bash
# 1. Install dependencies
npm install

# 2. Run both client and server (concurrently)
npm run dev

# 3. Open http://localhost:5173
```

### Testing

```bash
# Run the complete test suite (Server + Client)
npm test

# Run tests with coverage report
npm run test:coverage
```

### Environment Variables (optional)

| Variable                       | Default                           | Description                            |
| ------------------------------ | --------------------------------- | -------------------------------------- |
| `MONGODB_URI`                  | Read-only Atlas connection string | MongoDB connection                     |
| `GOOGLE_GENERATIVE_AI_API_KEY` | _(none)_                          | Gemini API key (server-level fallback) |
| `PORT`                         | `3001`                            | Server port                            |

> **Note:** The easiest way to set your API key is via the Admin panel at runtime. It's stored in memory only and never persisted to disk.

## Architecture

```mermaid
graph TD
    subgraph ClientLayer ["<b>Client Layer</b> :5173 - :3001"]
        Client["<b>React 19 Application</b><br/>TanStack Router · Tailwind v4 · shadcn/ui<br/><br/>/search → Streamed results (SSE)<br/>/admin → Live Config · Category Filter"]
    end

    subgraph ServerLayer ["<b>Server Layer</b> (:3001)"]
        Server["<b>Fastify 5 Server</b><br/>Vitest · Sharp · Analysis Cache<br/><br/>POST /api/search (SSE Pipeline)<br/>1. Optimized Resize (Sharp) → Cache Lookup<br/>2. Gemini: Image Analysis (Zod)<br/>3. MongoDB: Text Search<br/>4. Gemini: Multi-batch Re-ranking<br/>5. Final Ranked results + Telemetry"]
    end

    subgraph InfrastructureLayer ["<b>Infrastructure & AI Layer</b>"]
        MongoDB[("<b>MongoDB Atlas</b><br/>Read-only Catalog<br/>2,500 Products<br/>Text index on Title/Desc")]
        Gemini{"<b>Gemini Flash</b><br/>Vercel AI SDK<br/>generateObject + Zod<br/>Streaming Rankings"}
    end

    Client -- "/api/* (Vite proxy)" --> Server
    Server -- "DIP Repository" --> MongoDB
    Server -- "Structured AI Ops" --> Gemini

    %% Styling
    style ClientLayer fill:#eff6ff,stroke:#3b82f6,stroke-width:2px
    style ServerLayer fill:#f0fdf4,stroke:#22c55e,stroke-width:2px
    style InfrastructureLayer fill:#fff7ed,stroke:#f97316,stroke-width:2px
    style Client text-align:left,fill:#fff
    style Server text-align:left,fill:#fff
    style MongoDB fill:#fff
    style Gemini fill:#fff
```

### Server Domain Structure

```mermaid
graph LR
    Root["packages/server/src/"]

    subgraph Shared ["Shared (Infrastructure)"]
        S1["db.ts (MongoDB Singleton)"]
        S2["types.ts (Global Interfaces)"]
    end

    subgraph Search ["Search Domain"]
        R["product.repository.ts"]
        S["product-search.service.ts"]
        I["image-analysis.service.ts"]
        K["ranking.service.ts"]
        T["search.route.ts (Orchestrator)"]
    end

    subgraph Admin ["Admin Domain"]
        C["config.service.ts"]
        A["admin.route.ts"]
    end

    Root --> Shared
    Root --> Search
    Root --> Admin

    %% Styling
    style Shared fill:#f8fafc,stroke:#64748b
    style Search fill:#f0f9ff,stroke:#0ea5e9
    style Admin fill:#fff1f2,stroke:#f43f5e
```

## Stack Summary

| Layer    | Technology                                              |
| -------- | ------------------------------------------------------- |
| Client   | React 19, TanStack Router, Tailwind v4, shadcn/ui, Vite |
| Server   | Fastify 5, TypeScript, ESM                              |
| Database | MongoDB Atlas (native driver, read-only)                |
| AI       | Gemini Flash via Vercel AI SDK                          |
| Monorepo | npm workspaces                                          |
