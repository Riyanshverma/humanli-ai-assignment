FROM node:26.13.1-alpine
WORKDIR /app
RUN chown node:node /app
USER node
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci
COPY src ./src
COPY migrations ./migrations
COPY scripts ./scripts
COPY tests ./tests
COPY vitest.config.mjs ./
EXPOSE 3000
CMD ["npm", "start"]
