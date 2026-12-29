"""Train a supervised ensemble and export plain arrays, not executable model files."""

import numpy as np
from sklearn.ensemble import ExtraTreesClassifier, HistGradientBoostingClassifier


def train(x, y):
    h = HistGradientBoostingClassifier(
        max_iter=100,
        max_leaf_nodes=11,
        min_samples_leaf=24,
        l2_regularization=5,
        learning_rate=0.07,
        early_stopping=False,
        random_state=123,
    ).fit(x, y)
    f = ExtraTreesClassifier(
        n_estimators=180,
        min_samples_leaf=3,
        max_features=0.45,
        random_state=123,
        n_jobs=2,
    ).fit(x, y)
    return h, f


def pack(models):
    h, f = models
    # Histogram predictors include the shrinkage in their leaf value.
    forest = []
    for e in f.estimators_:
        t = e.tree_
        v = t.value[:, 0, :]
        v = v / v.sum(axis=1, keepdims=True)
        forest.append(
            np.column_stack(
                (t.feature, t.threshold, t.children_left, t.children_right, v)
            )
        )
    trees = []
    for group in h._predictors:
        for e in group:
            nodes = e.nodes
            feat = np.where(
                nodes["is_leaf"].astype(bool), -1, nodes["feature_idx"].astype(int)
            )
            trees.append(
                np.column_stack(
                    (
                        feat,
                        nodes["num_threshold"],
                        nodes["left"],
                        nodes["right"],
                        nodes["value"],
                    )
                )
            )

    def flatten(t):
        return np.vstack(t), np.cumsum([0] + [len(i) for i in t[:-1]])

    ht, hi = flatten(trees)
    ft, fi = flatten(forest)
    return dict(ht=ht, hi=hi, ft=ft, fi=fi, bias=h._baseline_prediction.ravel())


class Predictor:
    def __init__(self, data):
        self.d = dict(data)

    def leaves(self, x, prefix):
        roots = self.d[prefix + "i"]
        t = self.d[prefix + "t"]
        pos = np.tile(roots, (len(x), 1))
        rid = np.arange(len(x))[:, None]
        for _ in range(256):
            feat = t[pos, 0].astype(int)
            live = feat >= 0
            if not np.any(live):
                return t[pos, 4:]
            right = x[rid, feat] > t[pos, 1]
            pos = np.where(live, roots + t[pos, 2 + right.astype(int)].astype(int), pos)
        raise ValueError("Invalid tree depth")

    def components(self, x):
        a, b = [], []
        x = np.atleast_2d(np.asarray(x, dtype=float))
        if not np.isfinite(x).all():
            raise ValueError("Nonfinite model input")
        for i in range(0, len(x), 64):
            z = x[i : i + 64]
            v = self.leaves(z, "h").reshape(len(z), -1, 3).sum(axis=1) + self.d["bias"]
            p = np.exp(v - v.max(axis=1, keepdims=True))
            a.append(p / p.sum(axis=1, keepdims=True))
            b.append(self.leaves(z.astype("float32"), "f").mean(axis=1))
        return np.vstack(a), np.vstack(b)

    def predict(self, x):
        h, f = self.components(x)
        return (h + f) * 0.5
