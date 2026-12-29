from functools import lru_cache
from pathlib import Path
import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer

ROOT = Path(__file__).resolve().parent
ASSETS = ROOT / "assets"


@lru_cache(None)
def model(name):
    tok = Tokenizer.from_file(str(ASSETS / (name + ".json")))
    tok.enable_truncation(max_length=256)
    tok.enable_padding(pad_id=0)
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 1
    opts.inter_op_num_threads = 1
    opts.add_session_config_entry("session.intra_op.allow_spinning", "0")
    return tok, ort.InferenceSession(
        str(ASSETS / (name + ".onnx")),
        sess_options=opts,
        providers=["CPUExecutionProvider"],
    )


def infer(name, items):
    tok, session = model(name)
    ids = sorted(range(len(items)), key=lambda i: len(str(items[i])))
    chunks = []
    for start in range(0, len(ids), 24):
        enc = tok.encode_batch([items[i] for i in ids[start : start + 24]])
        feed = {
            i.name: np.array(
                [
                    getattr(
                        e,
                        {
                            "input_ids": "ids",
                            "token_type_ids": "type_ids",
                            "attention_mask": "attention_mask",
                        }[i.name],
                    )
                    for e in enc
                ],
                dtype=np.int64,
            )
            for i in session.get_inputs()
        }
        out = session.run(None, feed)[0]
        out = np.exp(out - out.max(axis=1, keepdims=True))
        out /= out.sum(axis=1, keepdims=True)
        chunks.append(out.astype("float32"))
    return np.vstack(chunks)[np.argsort(ids)]


@lru_cache(None)
def static():
    from safetensors.numpy import load_file

    return (
        Tokenizer.from_file(str(ASSETS / "potion-tokenizer.json")),
        load_file(ASSETS / "potion-model.safetensors")["embeddings"],
    )


def pieces(s):
    tok, M = static()
    ids = tok.encode(s, add_special_tokens=False).ids[:512]
    return M[ids] if ids else np.zeros((1, M.shape[1]), dtype="float32")


def embed(items):
    v = np.array([pieces(s).mean(axis=0) for s in items])
    return v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-8)


def alignment(a, r):
    u, v = pieces(a), pieces(r)

    def unit(m):
        return m / np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-8)

    sim = unit(u) @ unit(v).T
    return [
        z
        for w in [sim.max(0), sim.max(1)]
        for z in [w.mean(), w.min(), (w > 0.65).mean()]
    ]
