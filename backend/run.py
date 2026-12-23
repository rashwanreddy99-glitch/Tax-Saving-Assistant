"""Development and WSGI entry point for the Tax Saving Assistant Flask API."""

from __future__ import annotations

import os
import sys

from app import create_app


def _parse_port() -> int:
    raw = os.getenv("PORT", "5000").strip()
    try:
        port = int(raw)
    except ValueError as exc:
        raise ValueError("Environment variable PORT must be a valid integer between 1 and 65535.") from exc
    if not (1 <= port <= 65535):
        raise ValueError("Environment variable PORT must be between 1 and 65535.")
    return port


try:
    app = create_app()
except (RuntimeError, ValueError) as exc:
    print(f"Startup configuration error: {exc}", file=sys.stderr)
    raise SystemExit(1) from exc

if __name__ == "__main__":
    try:
        port = _parse_port()
    except ValueError as exc:
        print(f"Startup configuration error: {exc}", file=sys.stderr)
        raise SystemExit(1) from exc
    host = os.getenv("HOST", "127.0.0.1").strip() or "127.0.0.1"
    app.run(host=host, port=port, debug=app.config["DEBUG"])
