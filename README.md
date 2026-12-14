# Little Moments — family gallery

A small, self-hosted gallery for family photos and videos. Upload from the browser, browse in a responsive grid, open the carousel viewer, play videos, and permanently delete files. Media is kept in the host's `./media` folder, independently of the container image.

## Run with Docker Compose

1. Install Docker Engine or Docker Desktop with the Compose plugin on your family server.
2. In this directory, create the storage folder and ensure its owner matches the user ID and group ID configured in `compose.yaml` (defaults: `1000:1000`). For example, on a Linux server, set `PUID` and `PGID` in a `.env` file to the IDs of the account that should own uploads, then make `./media` writable by that account.
3. Start the service with `docker compose up -d --build`.
4. Open `http://127.0.0.1:8081` on this server. The service binds to localhost by default. To use a different port, set `GALLERY_PORT` in `.env`.

The default maximum request size is 512 MB. Set `MAX_UPLOAD_MB` in `.env` to adjust it. A single upload request may contain multiple files, but the combined request must fit this limit.

## Storage and backups

All uploaded files are stored under `./media` on the host. Back up that folder regularly to another disk or storage location. Deleting a memory in the gallery permanently deletes its file from that folder; it does not go to a recycle bin.

## Security and privacy

This app is designed for a trusted home network and currently has no user accounts or authentication. By default it is only accessible at `127.0.0.1:8081` and should not be exposed directly to the public internet. If remote access is needed, put it behind a VPN or an authenticated reverse proxy, use HTTPS, and restrict access to family members. Keep Docker and the host up to date. The app accepts common image/video extensions only; supported playback depends on the browser and codec.

## Development

The app uses Flask, Gunicorn, and plain HTML/CSS/JavaScript. To run it locally for development, install `requirements.txt` in a Python virtual environment and start `python app.py`; then open `http://localhost:8000`. Configure `MEDIA_DIR` to change the storage location and `MAX_UPLOAD_MB` to change the upload size limit.
