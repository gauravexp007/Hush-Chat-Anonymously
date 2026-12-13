# hush server. Build from the repo root:
#   docker build -t hush-api .
#   docker run -p 8000:8000 -v hush-data:/var/data hush-api

FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    HUSH_DATA=/var/data \
    PORT=8000

WORKDIR /srv

COPY backend/requirements.txt backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

COPY backend backend

# Holds the database, the uploads and the token key. Mount a disk here,
# or all data goes away when the server restarts.
RUN mkdir -p /var/data
VOLUME ["/var/data"]

EXPOSE 8000

CMD ["sh", "-c", "uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port ${PORT}"]
