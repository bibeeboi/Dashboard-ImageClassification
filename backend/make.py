# ML Experiment Dashboard Backend - Quick Scripts

# Usage: python make.py <command>
# Or from cmd: py make.py run

import subprocess
import sys
import os
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent
ENV_FILE = BACKEND_DIR / ".env"


def ensure_env():
    """Create .env from .env.example if it doesn't exist."""
    example = BACKEND_DIR / ".env.example"
    if not ENV_FILE.exists() and example.exists():
        print(f"Creating .env from .env.example")
        ENV_FILE.write_text(example.read_text())


def run_server():
    """Start the FastAPI development server."""
    ensure_env()
    print("Starting dev server...")
    subprocess.run([
        sys.executable, "-m", "uvicorn", "app.main:app",
        "--reload", "--host", "0.0.0.0", "--port", "8000"
    ], cwd=str(BACKEND_DIR))


def run_tests(args=None):
    """Run pytest test suite."""
    ensure_env()
    cmd = [sys.executable, "-m", "pytest"] + (args or [])
    subprocess.run(cmd, cwd=str(BACKEND_DIR))


def install():
    """Install dependencies."""
    pip = sys.executable + " -m pip"
    subprocess.run(f"{pip} install -r requirements.txt".split(), check=True)


def check_health():
    """Quick health check of the API."""
    try:
        import httpx
        resp = httpx.get("http://localhost:8000/api/v1/health", timeout=5)
        print(f"Status: {resp.status_code}")
        print(f"Response: {resp.json()}")
    except ImportError:
        print("httpx not installed. Install with: pip install httpx")
    except Exception as e:
        print(f"Server not reachable: {e}")
        print("Make sure the server is running: py make.py run")


def verify_registry(_args=None):
    """Verify all 32 models are discoverable."""
    os.chdir(str(BACKEND_DIR))
    sys.path.insert(0, str(BACKEND_DIR))
    from app.services.model_registry import build_registry
    models = build_registry()
    print(f"Models registered: {len(models)}")
    for m in models:
        exists = Path(m["model_path"]).exists()
        status = "✓" if exists else "✗"
        print(f"  {status} {m['experiment_id']:<22} {m['model_name']}")


COMMANDS = {
    "run": run_server,
    "test": run_tests,
    "install": install,
    "health": check_health,
    "verify": verify_registry,
}


def main():
    if len(sys.argv) < 2:
        print("Usage: py make.py <command>")
        print(f"Commands: {' '.join(COMMANDS.keys())}")
        return

    cmd = sys.argv[1].lower()
    if cmd in COMMANDS:
        args = sys.argv[2:] if len(sys.argv) > 2 else None
        COMMANDS[cmd](args)
    else:
        print(f"Unknown command: {cmd}")
        print(f"Available: {', '.join(COMMANDS.keys())}")


if __name__ == "__main__":
    main()
