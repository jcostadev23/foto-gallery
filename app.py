import os
import re
import shutil
import uuid
from pathlib import Path

from flask import (
    Flask,
    abort,
    jsonify,
    render_template,
    request,
    send_from_directory,
    url_for,
)
from werkzeug.middleware.proxy_fix import ProxyFix

BASE_DIR = Path(__file__).resolve().parent
MEDIA_DIR = Path(os.environ.get("MEDIA_DIR", BASE_DIR / "media")).resolve()
MEDIA_DIR.mkdir(parents=True, exist_ok=True)

IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".gif", ".webp", ".avif", ".heic"}
VIDEO_EXTENSIONS = {".mp4", ".mov", ".m4v", ".webm", ".ogv"}
ALLOWED_EXTENSIONS = IMAGE_EXTENSIONS | VIDEO_EXTENSIONS
MEDIA_NAME_RE = re.compile(r"^[0-9a-f]{32}_(.+)$")
MEDIA_ID_RE = re.compile(r"^[0-9a-f]{32}_[A-Za-z0-9_.-]+$")


def read_upload_limit():
    try:
        limit_mb = int(os.environ.get("MAX_UPLOAD_MB", "512"))
        return limit_mb if limit_mb > 0 else 512
    except ValueError:
        return 512


MAX_UPLOAD_MB = read_upload_limit()

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = MAX_UPLOAD_MB * 1024 * 1024
app.wsgi_app = ProxyFix(app.wsgi_app, x_prefix=1)


def safe_original_name(filename):
    from werkzeug.utils import secure_filename

    name = secure_filename(filename)
    if not name:
        return ""

    path = Path(name)
    extension = path.suffix.lower()
    stem = path.stem[:180]
    if not stem:
        return ""
    return f"{stem}{extension}" if extension else stem


def media_path(media_id):
    if not MEDIA_ID_RE.fullmatch(media_id):
        abort(404)

    raw_path = MEDIA_DIR / media_id
    if raw_path.is_symlink():
        abort(404)

    path = raw_path.resolve()
    if path.parent != MEDIA_DIR:
        abort(404)
    if path.suffix.lower() not in ALLOWED_EXTENSIONS:
        abort(404)
    if not path.is_file():
        abort(404)
    return path


@app.get("/")
def index():
    return render_template("index.html", max_upload_mb=MAX_UPLOAD_MB)


@app.get("/healthz")
def healthcheck():
    return jsonify(status="ok")


@app.get("/api/media")
def list_media():
    items = []
    for path in MEDIA_DIR.iterdir():
        if path.is_symlink() or not path.is_file():
            continue

        extension = path.suffix.lower()
        if extension not in ALLOWED_EXTENSIONS:
            continue

        match = MEDIA_NAME_RE.match(path.name)
        if not match:
            continue

        try:
            stat = path.stat()
        except OSError:
            continue

        items.append(
            {
                "id": path.name,
                "name": match.group(1) or "Untitled",
                "type": "video" if extension in VIDEO_EXTENSIONS else "image",
                "url": url_for("serve_media", filename=path.name),
                "size": stat.st_size,
                "modified": stat.st_mtime,
            }
        )

    items.sort(key=lambda item: item["modified"], reverse=True)
    return jsonify(items)


@app.post("/api/upload")
def upload_media():
    files = [file for file in request.files.getlist("files") if file.filename]
    if not files:
        return jsonify(error="Choose at least one photo or video to upload."), 400

    uploaded = []
    rejected = []
    for file in files:
        original_name = safe_original_name(file.filename)
        extension = Path(original_name).suffix.lower()
        if not original_name or extension not in ALLOWED_EXTENSIONS:
            rejected.append(file.filename)
            continue

        while True:
            stored_name = f"{uuid.uuid4().hex}_{original_name}"
            destination = MEDIA_DIR / stored_name
            if not destination.exists():
                break

        try:
            with destination.open("xb") as output:
                shutil.copyfileobj(file.stream, output)
        except OSError:
            destination.unlink(missing_ok=True)
            rejected.append(file.filename)
            continue

        uploaded.append(stored_name)

    if not uploaded:
        return jsonify(error="No supported files were uploaded.", rejected=rejected), 400
    return jsonify(uploaded=uploaded, rejected=rejected), 201


@app.delete("/api/media/<media_id>")
def delete_media(media_id):
    media_path(media_id).unlink()
    return "", 204


@app.get("/media/<path:filename>")
def serve_media(filename):
    media_path(filename)
    return send_from_directory(MEDIA_DIR, filename, conditional=True, max_age=3600)


@app.errorhandler(413)
def file_too_large(_error):
    return jsonify(error=f"Upload exceeds the {MAX_UPLOAD_MB} MB limit."), 413


@app.errorhandler(404)
def not_found(_error):
    if request.path.startswith("/api/"):
        return jsonify(error="Media not found."), 404
    return "Not found", 404


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=8000)
