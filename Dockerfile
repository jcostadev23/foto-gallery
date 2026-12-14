FROM python:3.14-alpine3.22

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    MEDIA_DIR=/app/media

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
    && addgroup -S gallery \
    && adduser -S -G gallery -h /app gallery \
    && mkdir -p /app/media \
    && chown -R gallery:gallery /app

COPY --chown=gallery:gallery app.py ./
COPY --chown=gallery:gallery templates ./templates
COPY --chown=gallery:gallery static ./static

USER gallery
EXPOSE 8000
CMD ["gunicorn", "--bind=0.0.0.0:8000", "--workers=2", "--threads=4", "--timeout=120", "app:app"]
