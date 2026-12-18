# SPDX-License-Identifier: GPL-3.0-or-later
# barOLA · Code por Hombrelobo
FROM python:3.12-slim

ARG GIT_COMMIT=""
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    TZ=Europe/Madrid \
    BAROLA_DATA=/data \
    BAROLA_COMMIT=${GIT_COMMIT} \
    PUID=1000 \
    PGID=1000

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .
RUN chmod +x docker/entrypoint.sh && mkdir -p /data

VOLUME /data
EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/estado', timeout=4)" || exit 1

ENTRYPOINT ["/app/docker/entrypoint.sh"]
# Un solo worker con hilos: SQLite y pocas personas a la vez
CMD ["gunicorn", "--workers", "1", "--threads", "8", "--bind", "0.0.0.0:8000", "--access-logfile", "-", "wsgi:app"]
