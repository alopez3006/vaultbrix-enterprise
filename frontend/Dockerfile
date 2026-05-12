# Build stage
FROM node:26-alpine AS builder

# Build arguments for NEXT_PUBLIC_* environment variables
ARG NEXT_PUBLIC_API_URL=http://localhost:4100
ARG NEXT_PUBLIC_APP_URL=http://localhost:3001
ARG NEXT_PUBLIC_SITE_URL=https://www.vaultbrix.com

# Make build args available as env vars during build
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL

# Install OpenSSL for pg native bindings
RUN apk add --no-cache openssl

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies (using npm install for flexibility with lock file)
RUN npm install --legacy-peer-deps

# Copy source
COPY . .

# Build (NEXT_PUBLIC_* vars are now available)
RUN npm run build

# Production stage
FROM node:26-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production

# Install OpenSSL for pg native bindings
RUN apk add --no-cache openssl

# Create non-root user
RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# Copy built files
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3001

ENV PORT=3001
ENV HOSTNAME="0.0.0.0"

CMD ["node", "server.js"]
