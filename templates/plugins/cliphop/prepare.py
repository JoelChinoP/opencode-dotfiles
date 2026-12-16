"""Offer copied files briefly via Wayland PRIMARY, leaving Ctrl+C intact."""

import fcntl
import hashlib
import json
import os
import stat
import struct
import subprocess
import tempfile
import time
from pathlib import Path
from urllib.parse import unquote_to_bytes, urlsplit

MIME = "application/x-cliphop-v1"
LIMIT = 20 * 1024 * 1024
TYPES = ("text/uri-list", "x-special/gnome-copied-files")


def output(*args):
    return subprocess.check_output(args, timeout=3, stderr=subprocess.DEVNULL)


def focused(node):
    if node.get("focused"):
        return node["id"] if node.get("app_id") == "com.mitchellh.ghostty" else None
    for child in node.get("nodes", []) + node.get("floating_nodes", []):
        found = focused(child)
        if found is not None:
            return found


def window():
    return focused(json.loads(output("swaymsg", "-r", "-t", "get_tree")))


def prepare(uris, stream):
    digest = hashlib.sha256()
    stream.seek(32)
    total = count = 0
    for line in uris.splitlines():
        if not line or line.startswith("#") or line in ("copy", "cut"):
            continue
        uri = urlsplit(line)
        if uri.scheme != "file" or uri.netloc not in ("", "localhost") or uri.query or uri.fragment:
            raise ValueError("Only local files can be pasted.")
        path = Path(os.fsdecode(unquote_to_bytes(uri.path)))
        if not path.is_absolute() or path.suffix.lower() not in (".pdf", ".png", ".jpg", ".jpeg", ".webp", ".gif"):
            raise ValueError("Copy PDF, PNG, JPEG, WebP or GIF files.")
        count += 1
        if count > 32:
            raise ValueError("Select at most 32 files.")
        fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
        with os.fdopen(fd, "rb") as file:
            info = os.fstat(fd)
            if not stat.S_ISREG(info.st_mode) or not info.st_size:
                raise ValueError("Only non-empty regular files are supported.")
            total += info.st_size
            if total > LIMIT:
                raise ValueError("The selection exceeds 20 MiB.")
            data = file.read(info.st_size + 1)
            if len(data) != info.st_size:
                raise ValueError("File changed during transfer.")
            if not (data.startswith((b"%PDF-", b"\x89PNG\r\n\x1a\n", b"\xff\xd8\xff", b"GIF87a", b"GIF89a"))
                    or data.startswith(b"RIFF") and data[8:12] == b"WEBP"):
                raise ValueError("Invalid PDF or image.")
            for part in (struct.pack(">I", len(data)), data):
                digest.update(part)
                stream.write(part)
    if not count:
        raise ValueError("Copy a PDF or image in Files first.")
    stream.seek(0)
    stream.write(digest.digest())
    stream.seek(0)


def main():
    target = window()
    if target is None:
        return
    runtime = os.environ["XDG_RUNTIME_DIR"]
    with open(Path(runtime) / "cliphop.lock", "a") as lock, tempfile.TemporaryFile(dir=runtime) as stream:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        types = output("wl-paste", "--list-types").decode().splitlines()
        mime = next((t for t in TYPES if t in types), None)
        if not mime:
            raise ValueError("Copy files in Files first. For screenshots use Ctrl+Alt+V.")
        prepare(output("wl-paste", "-n", "-t", mime).decode(), stream)
        if window() != target:
            return
        # Ghostty reads once for the permission dialog and again after Allow.
        with subprocess.Popen(["wl-copy", "-p", "-f", "-t", MIME], stdin=stream) as owner:
            try:
                for _ in range(40):
                    if owner.poll() is not None:
                        raise ValueError("Cannot offer files on Wayland PRIMARY.")
                    time.sleep(0.025)
                    if MIME.encode() in output("wl-paste", "-p", "--list-types").splitlines():
                        break
                else:
                    raise ValueError("Wayland PRIMARY is unavailable.")
                if window() != target:
                    return
                subprocess.run(["wtype", "-M", "ctrl", "-M", "alt", "-M", "shift", "-k", "p"],
                               check=True, timeout=3)
                fcntl.flock(lock, fcntl.LOCK_UN)
                try:
                    owner.wait(timeout=30)
                except subprocess.TimeoutExpired:
                    pass
            finally:
                if owner.poll() is None:
                    owner.kill()


if __name__ == "__main__":
    try:
        main()
    except BlockingIOError:
        pass
    except (ValueError, OSError, subprocess.SubprocessError) as error:
        message = str(error) if isinstance(error, ValueError) else "Could not prepare files. Check Ghostty and the SSH prompt."
        subprocess.run(["notify-send", "ClipHop", message], check=False)
