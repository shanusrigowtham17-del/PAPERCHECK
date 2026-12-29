"""Evidence features shared by training, offline evaluation and live inference."""

from functools import lru_cache
import re
import numpy as np
from neural import pieces
from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS
from difflib import SequenceMatcher


def stems(text):
    # Keep directional cues and remove inflectional endings for an extra soft-match channel.
    return [
        re.sub(r"(ies|ing|ed|es|s)$", "", s) if len(s) > 4 else s
        for s in re.findall(r"\w+", text.lower())
        if s not in ENGLISH_STOP_WORDS
        or s in {"no", "not", "less", "more", "same", "different", "both", "neither"}
    ]


def polarity(s):
    for w in re.findall(r"\w+", s.lower())[:4]:
        if w in {"yes", "true", "agree", "correct"}:
            return 1
        if w in {"no", "false", "disagree", "incorrect"}:
            return -1
    return 0


@lru_cache(512)
def units(s):
    a = pieces(s)
    return a / np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-8)


def ratio(n, d):
    return n / max(1, d)


def evidence_features(q, r, a, probs):
    qset = set(stems(q))
    A, R = stems(a), stems(r)
    x, y = set(A), set(R)
    fresh = y - qset
    use = x - qset
    shared = len(x & y)
    y_order = [w for w in R if w in x]
    x_order = [w for w in A if w in y]
    order = SequenceMatcher(None, y_order, x_order, autojunk=False).ratio()
    sign = polarity(a) * polarity(r)
    clauses = [
        set(stems(s))
        for s in re.split(r"[.;,!?]|\b(?:and|but|because|then|so)\b", r.lower())
    ]
    coverage = [len(t & x) / len(t) for t in clauses if t] or [0.0]
    novel_ref = " ".join(sorted(fresh))
    novel_ans = " ".join(sorted(use))
    sim = units(novel_ref) @ units(novel_ans).T
    v = sim.max(1)
    u = sim.max(0)
    nums = lambda s: set(re.findall(r"\d+(?:\.\d+)?", s))
    rn, an = nums(r), nums(a)
    small = re.findall(r"\w+", a.lower())
    ref = re.findall(r"\w+", r.lower())
    features = [
        *probs,
        probs[1] - probs[0],
        np.log((probs[1] + 1e-6) / (probs[0] + 1e-6)),
        *[
            float(b)
            for b in (sign == 1, sign == -1, polarity(a) != 0, polarity(r) != 0)
        ],
        order,
        ratio(shared, len(y)),
        ratio(shared, len(x)),
        ratio(shared, len(x | y)),
        ratio(len(fresh & use), len(fresh)),
        ratio(len(fresh & use), len(use)),
        len(use - fresh),
        len(fresh - use),
        len(use),
        len(fresh),
        ratio(len(A), len(R)),
        len(coverage),
        min(coverage),
        max(coverage),
        np.mean(coverage),
        ratio(sum(t > 0 for t in coverage), len(coverage)),
        v.mean(),
        u.mean(),
        v.min(),
        u.min(),
        (v > 0.55).mean(),
        (u > 0.55).mean(),
        len(rn - an),
        len(an - rn),
        len(an & rn),
        ratio(len(small), len(ref)),
        ratio(len(set(small)), len(small)),
        int(
            bool(
                re.search(r"\b(don.t know|idk|no idea|not sure|i forgot)\b", a.lower())
            )
        ),
        int(
            bool(
                re.search(
                    r"\b(explain|why|describe|evidence|how do you know)\b", q.lower()
                )
            )
        ),
        int(
            bool(
                re.search(r"\b(because|so|therefore|since|if|then|cause)\b", a.lower())
            )
        ),
        int(
            bool(
                re.search(r"\b(because|so|therefore|since|if|then|cause)\b", r.lower())
            )
        ),
    ]
    return features


def decide(prob, check, alternates=False):
    # The learned evidence model normally decides. Extra teacher-supplied variants
    # are outside its single-reference training distribution.
    if alternates and check[1] > 0.96:
        return 2
    if check[0] > 0.985 and prob[1] < 0.38:
        return 0
    return int(np.argmax(prob))
