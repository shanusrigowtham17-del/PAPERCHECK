"""Fetch published model files once. Verify every byte before installation."""

import hashlib, sys, urllib.request, shutil, tempfile, os
from pathlib import Path

root = Path(__file__).resolve().parent
potion = "minishlab/potion-base-8M/resolve/bf8b056651a2c21b8d2565580b8569da283cab23/"
verify = "Xenova/nli-deberta-v3-small/resolve/6bc2a55c7c0f7e2bc68de60bb248e523e2612abb/"
qwen = (
    "Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/9217f5db79a29953eb74d5343926648285ec7e67/"
)
files = {
    "potion-model.safetensors": (
        potion + "model.safetensors",
        "f65d0f325faadc1e121c319e2faa41170d3fa07d8c89abd48ca5358d9a223de2",
    ),
    "potion-tokenizer.json": (
        potion + "tokenizer.json",
        "e67e803f624fb4d67dea1c730d06e1067e1b14d830e2c2202569e3ef0f70bb50",
    ),
    "nli.json": (
        verify + "tokenizer.json",
        "a86f883318afa11c8c10466f1bf4efaeb6ded28a52cbe57217a8fa0d0a2a87df",
    ),
    "nli.onnx": (
        verify + "onnx/model_quantized.onnx",
        "4edae6adf6ef735d3983a052113e8a235da2e9ac6a6cadf33f3fc088117e6051",
    ),
    "qwen.gguf": (
        qwen + "qwen2.5-0.5b-instruct-q4_k_m.gguf",
        "74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db",
    ),
}


def checksum(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


if __name__ == "__main__":
    for name, (link, digest) in files.items():
        if "--core" in sys.argv and name == "qwen.gguf":
            continue
        dst = root / "assets" / name
        if not dst.exists():
            print("Downloading", name, flush=True)
            with tempfile.TemporaryDirectory(dir=dst.parent) as d:
                temp = Path(d) / "weights"
                with (
                    urllib.request.urlopen(
                        "https://huggingface.co/" + link, timeout=150
                    ) as stream,
                    temp.open("wb") as f,
                ):
                    shutil.copyfileobj(stream, f)
                if checksum(temp) != digest:
                    sys.exit("Unexpected download for " + name)
                os.replace(temp, dst)
        if checksum(dst) != digest:
            sys.exit("Unexpected local file: " + name)
        print("Verified", name)
