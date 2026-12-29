"""One-command local setup for macOS, Linux and Windows."""

from pathlib import Path
import subprocess, sys, os, venv, platform


def main():
    os.chdir(Path(__file__).resolve().parent)
    if sys.version_info[:2] not in [(3, 11), (3, 12), (3, 13)]:
        raise SystemExit("Use Python 3.12 for the tested setup.")
    py = Path(".venv") / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    if not py.exists():
        venv.create(".venv", with_pip=True)

    def run(*args):
        subprocess.run([str(py), *args], check=True)

    core = "--core" in sys.argv
    if not Path(".venv/core-ready").exists():
        run("-m", "pip", "install", "-r", "requirements.txt")
        Path(".venv/core-ready").touch()
    if not core and not Path(".venv/generation-ready").exists():
        cpu = (
            "metal"
            if platform.system() == "Darwin" and platform.machine() == "arm64"
            else "cpu"
        )
        try:
            run(
                "-m",
                "pip",
                "install",
                "--only-binary=llama-cpp-python",
                "--extra-index-url",
                "https://abetlen.github.io/llama-cpp-python/whl/" + cpu,
                "llama-cpp-python==0.3.32",
            )
        except subprocess.CalledProcessError:
            print(
                "No compatible generation wheel. To enable drafts install llama-cpp-python in .venv. Starting the scorer and retrieval only.",
                flush=True,
            )
            core = True
        else:
            Path(".venv/generation-ready").touch()
    run("setup_models.py", *(["--core"] if core else []))
    run("app.py")


if __name__ == "__main__":
    main()
