
FROM oven/bun as runtime

WORKDIR /app


COPY ./drizzle/migrations ./drizzle/migrations

COPY /dist/server server
COPY /dist/ui ui
COPY /dist/cli cli
COPY /dist/seeds dist/seeds

RUN mkdir -p db/sqlite

ENV NODE_ENV=production
ENV PORT=8080

CMD ["bun", "./server"]

EXPOSE 8080