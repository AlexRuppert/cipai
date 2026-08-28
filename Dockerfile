
FROM oven/bun as runtime

WORKDIR /app

RUN bun add drizzle-kit@rc drizzle-orm@rc @libsql/client
COPY scripts scripts
COPY drizzle.config.ts drizzle.config.ts
COPY package.json package.json
COPY ./src/schema.ts ./src/schema.ts

COPY /dist/server server
COPY /dist/ui ui

ENV NODE_ENV=production
ENV PORT=8080
RUN bun db:init
CMD ["./server"]

EXPOSE 8080