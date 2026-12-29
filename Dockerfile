FROM node:24-bookworm-slim AS frontend
WORKDIR /build
COPY Frontend/package.json Frontend/package-lock.json ./
RUN npm ci
COPY Frontend/ ./
ENV VITE_API_BASE_URL=/
RUN npm run build

FROM python:3.12-slim-bookworm
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends libgl1 libglib2.0-0 libgomp1 && rm -rf /var/lib/apt/lists/*
COPY Backend/requirements.txt ./Backend/
RUN pip install --no-cache-dir torch torchvision --index-url https://download.pytorch.org/whl/cpu \
    && pip install --no-cache-dir -r Backend/requirements.txt lap
COPY Backend/ ./Backend/
COPY best.pt video_sidat1.mp4 ./
COPY --from=frontend /build/dist ./web
RUN useradd --create-home sidat
USER sidat
ENV SIDAT_WEB_DIR=/app/web SESSION_COOKIE_SECURE=true
EXPOSE 8000
CMD ["sh", "-c", "exec uvicorn Backend.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
