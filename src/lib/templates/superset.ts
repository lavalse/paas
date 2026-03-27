import crypto from "crypto";
import path from "path";
import fs from "fs/promises";

interface SupersetConfig {
  port: number;
  pgPort: number;
  redisPort: number;
  projectName: string;
}

export async function generateSupersetFiles(
  runtimePath: string,
  config: SupersetConfig
): Promise<void> {
  const secretKey = crypto.randomBytes(32).toString("hex");

  // Write the Python config file to the runtime directory (mounted as volume)
  const configContent = `
import os

SECRET_KEY = os.environ.get("SUPERSET_SECRET_KEY", "default-secret")
SQLALCHEMY_DATABASE_URI = "postgresql+psycopg2://superset:superset@superset-db:5432/superset"

REDIS_HOST = "superset-cache"
REDIS_PORT = "6379"

class CeleryConfig:
    broker_url = f"redis://{REDIS_HOST}:{REDIS_PORT}/0"
    result_backend = f"redis://{REDIS_HOST}:{REDIS_PORT}/1"

CELERY_CONFIG = CeleryConfig
WTF_CSRF_ENABLED = False
`.trimStart();

  await fs.writeFile(path.join(runtimePath, "superset_config.py"), configContent);

  // Write the init bootstrap script
  const initScript = `#!/bin/bash
set -e
superset db upgrade
superset fab create-admin --username admin --firstname Admin --lastname User --email admin@superset.com --password admin || true
superset init
`;
  await fs.writeFile(path.join(runtimePath, "init.sh"), initScript, { mode: 0o755 });

  // Shared environment
  const envBlock = `
      SUPERSET_SECRET_KEY: "${secretKey}"
      SUPERSET_CONFIG_PATH: /app-config/superset_config.py`;

  // Shared volume mount
  const configMount = `
      - ./superset_config.py:/app-config/superset_config.py:ro`;

  const composeContent = `services:
  superset-db:
    image: postgres:15-alpine
    container_name: \${COMPOSE_PROJECT_NAME}-db
    environment:
      POSTGRES_USER: superset
      POSTGRES_PASSWORD: superset
      POSTGRES_DB: superset
    ports:
      - "${config.pgPort}:5432"
    volumes:
      - superset_pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U superset"]
      interval: 5s
      timeout: 5s
      retries: 5

  superset-cache:
    image: redis:7-alpine
    container_name: \${COMPOSE_PROJECT_NAME}-cache
    ports:
      - "${config.redisPort}:6379"
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 5s
      retries: 5

  superset-init:
    image: apache/superset:latest-dev
    container_name: \${COMPOSE_PROJECT_NAME}-init
    depends_on:
      superset-db:
        condition: service_healthy
      superset-cache:
        condition: service_healthy
    environment:${envBlock}
    volumes:${configMount}
      - ./init.sh:/app-config/init.sh:ro
    command: ["bash", "/app-config/init.sh"]

  superset-app:
    image: apache/superset:latest-dev
    container_name: \${COMPOSE_PROJECT_NAME}-app
    depends_on:
      superset-init:
        condition: service_completed_successfully
    ports:
      - "${config.port}:8088"
    environment:${envBlock}
    volumes:${configMount}
    command: ["gunicorn", "--bind", "0.0.0.0:8088", "--workers", "2", "--timeout", "120", "superset.app:create_app()"]
    healthcheck:
      test: ["CMD-SHELL", "curl -f http://localhost:8088/health || exit 1"]
      interval: 15s
      timeout: 10s
      retries: 10
      start_period: 60s

  superset-worker:
    image: apache/superset:latest-dev
    container_name: \${COMPOSE_PROJECT_NAME}-worker
    depends_on:
      superset-init:
        condition: service_completed_successfully
    environment:${envBlock}
    volumes:${configMount}
    command: ["celery", "--app=superset.tasks.celery_app:app", "worker", "--pool=prefork", "--concurrency=2", "-Ofair"]

volumes:
  superset_pgdata:
`;

  await fs.writeFile(path.join(runtimePath, "docker-compose.yml"), composeContent);
}
