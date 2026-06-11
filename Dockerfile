FROM node:22-alpine AS build
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY tsconfig.json ./
COPY tsconfig.build.json ./
COPY nest-cli.json ./
COPY src ./src
RUN npm run build

FROM node:22-alpine AS production
WORKDIR /app

# Contracts come from the in-repo contracts/ directory. The runtime
# resolves PROTO_PATH=/app/protos (see docker-compose.yml) and also
# falls back to /app/protos automatically when PROTO_PATH is unset —
# this is what makes raw `docker run` self-bootstrapping. Either way,
# the Dockerfile lays the protos out at /app/protos/user.proto.
COPY --from=build /app/package*.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY contracts/ /app/protos/
# JSON persistence files (documented academic divergence — see README.md).
# These are seeded into the image at /app/, the same directory that
# becomes process.cwd() when the container starts (WORKDIR=/app). The
# controller reads them via `path.join(process.cwd(), 'user_profiles.json')`,
# so this is the only correct layout for raw `docker run`.
# A named volume can be mounted at /app/ in production to persist
# mutations across container restarts; see docker-compose.yml.
COPY user_profiles.json /app/user_profiles.json
COPY upgraded_roles.json /app/upgraded_roles.json

EXPOSE 50051
WORKDIR /app
CMD ["node", "dist/main"]
