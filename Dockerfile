FROM node:22-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci

FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app ./
RUN mkdir -p /app/uploads
EXPOSE 3000
# Apply the schema, then start (starter data is seeded on first boot).
CMD ["sh", "-c", "npx drizzle-kit push --force && npm run start"]
