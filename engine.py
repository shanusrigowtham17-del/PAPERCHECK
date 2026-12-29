"""One scoring path for human-labelled evaluations and interactive reviews."""

import os

for name in [
    "OMP_NUM_THREADS",
    "OPENBLAS_NUM_THREADS",
    "MKL_NUM_THREADS",
    "RAYON_NUM_THREADS",
]:
    os.environ[name] = "2"
import re, json, math
from collections import defaultdict, Counter
import numpy as np
from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS
from neural import ASSETS, embed, infer, alignment
from evidence import evidence_features, decide
from ensemble import Predictor

LABELS = ["Incorrect", "Partial", "Correct"]


def norm(t):
    return " ".join(re.findall(r"[\w]+|[+\-=/<>]", t.lower()))


def tokens(t):
    return set(norm(t).split())


def words(t):
    return tokens(t) - ENGLISH_STOP_WORDS


def proportions(a, b):
    c = len(a & b)
    return [c / max(1, len(a)), c / max(1, len(b)), c / max(1, len(a | b))]


def grams(s):
    return {s[i : i + 3] for i in range(len(s) - 2)}


def lexical(q, r, a):
    w, x, y = map(words, (q, r, a))
    u, v = map(norm, (a, r))
    neg = {
        "no",
        "never",
        "not",
        "cannot",
        "without",
        "isn",
        "don",
        "won",
        "less",
        "decrease",
        "decreases",
    }
    return [
        len(u),
        len(v),
        len(y),
        len(x),
        len(y) / max(1, len(x)),
        len(x - y),
        len(y - x - w),
        *proportions(y, x),
        *proportions(y - w, x - w),
        *proportions(y, w),
        *proportions(tokens(a), tokens(r)),
        *proportions(grams(u), grams(v)),
        int(bool(tokens(a) & neg) != bool(tokens(r) & neg)),
        int(u == v),
        int(set(re.findall(r"\d+", a)) == set(re.findall(r"\d+", r))),
    ]


class Bank:
    def __init__(self, rows, vec):
        self.rows = rows
        self.vec = vec
        self.groups = defaultdict(list)
        self.answers = []
        for i, (q, r, a, l) in enumerate(rows):
            self.groups[norm(q), norm(r)].append(i)
            self.answers.append(norm(a))

    def collect(self, q, r, a, V, exclude=True):
        key = norm(a)
        ids = [
            i
            for i in self.groups[norm(q), norm(r)]
            if not exclude or self.answers[i] != key
        ]
        x = []
        if ids:
            sims = self.vec[ids] @ V
            order = np.argsort(-sims)
            ids = [ids[j] for j in order]
            sims = sims[order]
            labels = np.array([self.rows[i][3] for i in ids])
            vote = np.exp(15 * (sims - sims[0]))
            for l in range(3):
                sub = sims[labels == l]
                x.extend(
                    [
                        len(sub) / len(ids),
                        sub[0] if len(sub) else 0,
                        np.mean(sub[:3]) if len(sub) else 0,
                        vote[labels == l].sum() / vote.sum(),
                        np.mean(labels[:5] == l),
                        float(labels[0] == l),
                    ]
                )
        else:
            x = [-1] * 18
        return x, [self.rows[i][2:] for i in ids[:3]]


def vector(q, r, a, Q, R, A, bank):
    few, near = bank.collect(q, r, a, A)
    return [
        *lexical(q, r, a),
        float(Q @ A),
        float(R @ A),
        float(R @ Q),
        float((A - Q) @ (R - Q)),
        *alignment(a, r),
        *few,
    ], near


def verify(p, nli):
    # Conservative overrides. Retain both decisions and require teacher sign-off.
    if nli[0] > 0.94:
        return 0
    if nli[1] > 0.96:
        return 2
    return int(p.argmax())


def nearest(query, passages, limit=3):
    if not passages:
        return []
    vec = embed([query] + passages)
    cosine = vec[1:] @ vec[0]
    sets = [words(p) for p in passages]
    counts = Counter(t for s in sets for t in s)
    lex = np.array(
        [
            sum(math.log((len(sets) + 1) / (counts[t] + 0.5)) for t in words(query) & s)
            / math.sqrt(max(1, len(s)))
            for s in sets
        ]
    )
    score = 0.75 * cosine + 0.25 * lex / max(float(lex.max()), 0.001)
    return [(int(i), float(score[i])) for i in np.argsort(-score)[:limit]]


def split_docs(docs):
    chunks = []
    for para in docs.splitlines():
        block = []
        for w in para.split():
            block.append(w)
            if len(block) == 75:
                chunks.append(" ".join(block))
                block = block[-10:]
        if block and (
            len(block) > 10 or not chunks or not chunks[-1].endswith(" ".join(block))
        ):
            chunks.append(" ".join(block))
    return list(dict.fromkeys(chunks))


class Grader:
    def __init__(self):
        rows = json.loads((ASSETS / "bank.json").read_text())
        data = np.load(ASSETS / "train.npz", allow_pickle=False)
        self.bank = Bank(rows, data["A"])
        with np.load(ASSETS / "ensemble.npz", allow_pickle=False) as model_data:
            self.models = Predictor(model_data)

    def raw(self, q, r, a, nli):
        v, near = vector(q, r, a, *embed([q, r, a]), self.bank)
        return v + evidence_features(q, r, a, nli), near

    def score_many(self, cases):
        # Each entry contains question, single criterion, answer and NLI output only.
        X = [self.raw(q, r, a, nli)[0] for q, r, a, nli in cases]
        probs = self.models.predict(X)
        return probs, [decide(p, t[3]) for p, t in zip(probs, cases, strict=True)]

    def grade(self, q, criteria, answer, docs=""):
        passages = split_docs(docs)
        sentences = [
            s.strip() for s in re.split(r"(?<=[.!?])\s+|\n+", answer) if s.strip()
        ]
        if not sentences:
            raise ValueError("Enter a student response.")
        results = []
        for c in criteria:
            variants = [s.strip() for s in c["text"].splitlines() if s.strip()]
            r = variants[0]
            query = q + " " + r
            hits = nearest(query, passages)
            sources = [
                {"id": i + 1, "text": passages[i], "rank": round(score, 3)}
                for i, score in hits
            ]
            # Retrieve answer evidence for long / multi-criterion answers.
            if len(criteria) == 1 and len(answer.split()) <= 120:
                evidence = answer
            else:
                parts = split_docs("\n".join(sentences))
                ix = nearest(r, parts, 1)
                evidence = " ".join(parts[i] for i in sorted(i for i, _ in ix))
            checks = infer("nli", [(evidence, t) for t in variants])
            nli = checks[checks[:, 1].argmax()]
            v, near = self.raw(q, r, evidence, nli)
            p = self.models.predict([v])[0]
            base = int(p.argmax())
            l = decide(p, nli, len(variants) > 1)
            reasons = []
            if (
                len(variants) > 1
                and checks[:, 0].max() > 0.94
                and checks[:, 1].max() > 0.96
            ):
                reasons.append("Conflicting rubric variants")
            if base != l:
                reasons.append("Verifier changed the first decision")
            if l == 1:
                reasons.append("Check partial credit")
            if max(p) < 0.78:
                reasons.append("Uncertain class")
            if nli[0] > 0.6 and l > 0:
                reasons.append("Possible contradiction")
            if nli[1] > 0.8 and l == 0:
                reasons.append("Possible missed credit")
            if not near:
                reasons.append("New rubric")
            if evidence != answer:
                reasons.append("Check selected excerpt")
            if len(evidence.split()) > 100:
                reasons.append("Long response")
            feedback = (
                [
                    "Check your explanation against this point",
                    "Develop this point further",
                    "Your response appears to cover this point",
                ][l]
                + ": "
                + r
            )
            if sources:
                feedback += (
                    " See passage "
                    + str(sources[0]["id"])
                    + " — "
                    + sources[0]["text"][:220]
                )
            results.append(
                dict(
                    **c,
                    points=c["weight"] * l / 2,
                    label=LABELS[l],
                    base=LABELS[base],
                    evidence=evidence,
                    support=round(float(nli[1]), 3),
                    contradiction=round(float(nli[0]), 3),
                    probabilities=[round(float(z), 4) for z in p],
                    reasons=reasons,
                    feedback=feedback,
                    sources=sources,
                    examples=[dict(answer=s, label=LABELS[k]) for s, k in near],
                )
            )
        return dict(
            items=results,
            score=sum(z["points"] for z in results),
            maximum=sum(z["weight"] for z in results),
            review=any(z["reasons"] for z in results),
        )
