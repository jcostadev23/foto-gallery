# Little Moments — family gallery

A small, self-hosted gallery for family photos and videos. Upload from the browser, browse in a responsive grid, open the carousel viewer, play videos, and permanently delete files. Media is kept in the host's `./media` folder, independently of the container image.

## Run with Docker Compose

1. Install Docker Engine or Docker Desktop with the Compose plugin on your family server.
2. Copy `.env.example` to `.env`. On Linux, set `PUID` and `PGID` to the IDs of the account that should own uploaded files, and make `./media` writable by that account.
3. Start the service with `docker compose up -d --build`, then check its state with `docker compose ps`. Compose reports the service as healthy after its HTTP health check succeeds.
4. Open `http://127.0.0.1:8081` on the server. From another device on the same network, open `http://<server-lan-ip>:8081` and allow that port through the server firewall only for trusted devices. Change `GALLERY_PORT` in `.env` to use another host port. Set `GALLERY_BIND_IP=127.0.0.1` if access should be limited to the server itself or a host-based reverse proxy.

The default maximum request size is 512 MB. Set `MAX_UPLOAD_MB` in `.env` to adjust it. A single upload request may contain multiple files, but the combined request must fit this limit. If using a reverse proxy, configure its request-body limit to at least this size.

### Reverse proxy under a path prefix

To serve the gallery at a subpath such as `/photo-gallery/`, configure the proxy to strip that prefix before forwarding requests to the app and to send `X-Forwarded-Prefix: /photo-gallery`. Forward requests for the page, `/static/`, `/api/`, and `/media/` through that same prefix. The app uses the forwarded prefix when generating asset, API, and media URLs.

## Storage and backups

All uploaded files are stored under `./media` on the host. Back up that folder regularly to another disk or storage location. Deleting a memory in the gallery permanently deletes its file from that folder; it does not go to a recycle bin.

## Security and privacy

This app has no user accounts or authentication, and gallery users can upload and permanently delete files. The Compose default publishes port `8081` on all host interfaces so other devices can reach it; this does not itself configure firewall or router access. Do not expose it directly to the public internet. For remote access, use a VPN or an authenticated reverse proxy with HTTPS and restrict access to family members. Keep Docker and the host up to date. The app accepts common image/video extensions only; supported playback depends on the browser and codec.

## Troubleshooting

- `docker compose ps` should show a port mapping from the selected host port (default `8081`) to container port `8000`, and health status `healthy`.
- If a proxy shows `502`, check `docker compose logs family-gallery` and verify the proxy upstream points to the host's published port. Gunicorn listens on port `8000` inside the container.
- If the page loads without styling or behavior, check that the static files return HTTP `200` through the same address used to open the page. A reverse proxy must forward `/static/` and the API and media paths as well as `/`; for a path-prefix deployment, see the proxy setup above.
- Rebuild after pulling changes with `docker compose up -d --build`.

## Development

The app uses Flask, Gunicorn, and plain HTML/CSS/JavaScript. To run it locally for development, install `requirements.txt` in a Python virtual environment and start `python app.py`; then open `http://localhost:8000`. Configure `MEDIA_DIR` to change the storage location and `MAX_UPLOAD_MB` to change the upload size limit.
