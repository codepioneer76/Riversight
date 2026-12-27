"""
Why did the trained model gain nothing one day ahead? The study behind docs/PREDICTIVE_ANALYTICS.md.

Every choice is made on the training and validation years. The test years are printed only with --test, after the choice.
The measure is always the same: mean absolute error in the unit of the river, against "no change".

    python independent/forecast_study.py [--test] [another-river.csv ...]

Another river: a CSV file whose last column is the daily discharge, with one header line and no missing days.
"""
import csv
import sys
from pathlib import Path

import numpy as np

HORIZON, LAGS, SPLIT = 7, 14, 0.7
PENALTIES = (1e-4, 1e-3, 1e-2, 1e-1, 1, 10, 100)


def rows(v, start, end):
    t = np.arange(start + LAGS - 1, end - HORIZON)
    return t, np.stack([v[t]] + [v[t] - v[t - k] for k in range(1, LAGS)], 1), np.stack([v[t + h] - v[t] for h in range(1, HORIZON + 1)], 1)


def squared(past, ahead, penalty):
    mean, sd, offset = past.mean(0), past.std(0), ahead.mean(0)
    z = (past - mean) / sd
    w = np.linalg.solve(z.T @ z + penalty * len(z) * np.eye(z.shape[1]), z.T @ (ahead - offset))
    return lambda x: offset + (x - mean) / sd @ w


def absolute(past, ahead, penalty):
    """Least absolute error, by repeated weighted least squares."""
    mean, sd = past.mean(0), past.std(0)
    z, keep = np.c_[np.ones(len(past)), (past - mean) / sd], np.eye(past.shape[1] + 1) * penalty * len(past)
    keep[0, 0], columns = 0, []
    for y in ahead.T:
        w = np.ones(len(y))
        for _ in range(60):
            b = np.linalg.solve(z.T @ (z * w[:, None]) + keep, z.T @ (w * y))
            w = 1 / np.maximum(np.abs(y - z @ b) / np.abs(y).mean(), 1e-4)
            w /= w.mean()
        columns.append(b)
    b = np.array(columns).T
    return lambda x: np.c_[np.ones(len(x)), (x - mean) / sd] @ b


def study(name, y, show_test):
    n = len(y)
    cut = round(n * SPLIT)
    check = cut - round(cut * 0.25)
    print(f"\n{name}: {n} days. Lag-1 correlation of the flow {np.corrcoef(y[:cut - 1], y[1:cut])[0, 1]:.2f}, of its logarithm {np.corrcoef(np.log(y[:cut - 1]), np.log(y[1:cut]))[0, 1]:.2f}, of its daily change {np.corrcoef(np.diff(y[:cut])[:-1], np.diff(y[:cut])[1:])[0, 1]:.2f}")

    def predict(make, log, penalty):
        v = np.log(y) if log else y
        _, past, ahead = rows(v, 0, check)
        f = make(past, ahead, penalty)

        def on(start, end):
            t, past, _ = rows(v, start, end)
            c, real = f(past), np.stack([y[t + h] - y[t] for h in range(1, HORIZON + 1)], 1)
            return real, y[t][:, None] * np.expm1(c) if log else c
        return on

    for label, make, log in (("squared error, values", squared, False), ("squared error, logarithms", squared, True), ("absolute error, values", absolute, False)):
        tries = [(np.abs(np.subtract(*predict(make, log, p)(check, cut))).mean(), p) for p in PENALTIES]
        on = predict(make, log, min(tries)[1])
        for part, span in (("validation", (check, cut)), ("test", (cut, n))):
            if part == "test" and not show_test:
                continue
            real, made = on(*span)
            gain = 1 - np.abs(real - made).mean(0) / np.abs(real).mean(0)
            rms = 1 - np.sqrt(((real - made) ** 2).mean(0)) / np.sqrt((real**2).mean(0))
            top = np.argsort(-real[:, 0])[: len(real) // 10]
            rise = 1 - np.abs(real - made)[top, 0].mean() / np.abs(real)[top, 0].mean()
            print(f"  {label:27} {part:10} penalty {min(tries)[1]:<6g} mean error 1, 3, 7 days: {gain[0]:+.0%} {gain[2]:+.0%} {gain[6]:+.0%}   root mean square: {rms[0]:+.0%} {rms[2]:+.0%} {rms[6]:+.0%}   greatest rises, 1 day: {rise:+.0%}")


def last_column(path):
    with open(path, newline="", encoding="utf-8") as f:
        return np.array([float(r[-1]) for r in list(csv.reader(f))[1:]])


if __name__ == "__main__":
    files = [Path(__file__).resolve().parent.parent / "public/examples/choptank-river-daily-discharge.csv", *(a for a in sys.argv[1:] if a != "--test")]
    for file in files:
        study(Path(file).stem, last_column(file), "--test" in sys.argv)
