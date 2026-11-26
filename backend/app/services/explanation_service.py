"""Local, per-student SHAP explanations for the supplied Random Forest."""

from __future__ import annotations

import threading
from typing import Any

import numpy as np
import pandas as pd
from scipy import sparse

from app.schemas.prediction import ExplanationFactor, PredictionExplanation

DISCLAIMER = (
    "These factors describe how the model arrived at its estimate. They do not "
    "establish the causes of a student's academic performance."
)

DISPLAY_NAMES = {
    "Pstatus": "Parent cohabitation status",
    "Medu": "Mother's education level",
    "Fedu": "Father's education level",
    "Mjob": "Mother's job category",
    "Fjob": "Father's job category",
    "Dalc": "Weekday alcohol-use rating",
    "Walc": "Weekend alcohol-use rating",
    "G1": "First-period grade (G1)",
    "G2": "Second-period grade (G2)",
    "G3": "G3 (excluded)",
    "studytime": "Study-time category",
    "traveltime": "Travel-time category",
    "failures": "Previous class failures",
    "absences": "Recorded absences",
    "famrel": "Family relationship rating",
    "freetime": "Free-time rating",
    "goout": "Going-out rating",
    "health": "Self-reported health rating",
}


def _dense(matrix: Any) -> np.ndarray:
    return matrix.toarray() if sparse.issparse(matrix) else np.asarray(matrix)


def _class_one_values(values: Any, class_index: int, feature_count: int) -> np.ndarray:
    """Normalize SHAP's version-dependent binary classifier output shape."""
    if isinstance(values, list):
        if class_index >= len(values):
            raise ValueError("SHAP did not return contributions for class 1")
        values = values[class_index]
    result = np.asarray(values, dtype=float)
    if result.ndim == 3:
        result = result[0, :, class_index]
    elif result.ndim == 2:
        if result.shape[0] != 1:
            raise ValueError("SHAP returned an unexpected sample dimension")
        result = result[0]
    if result.ndim != 1 or result.shape[0] != feature_count:
        raise ValueError("SHAP returned contributions with an unexpected shape")
    return result


def _class_one_base(values: Any, class_index: int) -> float:
    result = np.asarray(values, dtype=float)
    if result.ndim == 0:
        return float(result)
    if result.ndim == 1:
        return float(result[class_index]) if result.size > 1 else float(result[0])
    if result.ndim == 2 and result.shape[0] == 1:
        return float(result[0, class_index]) if result.shape[1] > 1 else float(result[0, 0])
    raise ValueError("SHAP returned an unexpected base-value shape")


def _feature_label(name: str) -> str:
    return DISPLAY_NAMES.get(name, name.replace("_", " ").capitalize())


class PredictionExplanationService:
    """Caches a probability-space TreeExplainer for the loaded fitted forest."""

    def __init__(self) -> None:
        self._explainer: Any | None = None
        self._transformed_names: list[str] | None = None
        self._feature_names: list[str] | None = None
        self._init_lock = threading.RLock()

    def _initialize(self, pipeline: Any, feature_names: list[str], dataset_path: Any) -> None:
        with self._init_lock:
            if self._explainer is not None:
                return
            try:
                import shap
            except ImportError as exc:
                raise RuntimeError("SHAP is not installed in the backend environment") from exc

            named_steps = getattr(pipeline, "named_steps", {})
            preprocessor = named_steps.get("preprocessor")
            estimator = named_steps.get("classifier")
            if preprocessor is None or estimator is None:
                raise ValueError("The supplied fitted pipeline has unexpected steps")

            # Build a small fixed background from input columns only. G3 and the
            # academic-risk target are never passed through preprocessing here.
            source = pd.read_csv(dataset_path, usecols=feature_names)
            if source.empty:
                raise ValueError("The source dataset has no explanation background rows")
            background = source.sample(n=min(32, len(source)), random_state=42)
            transformed_background = _dense(preprocessor.transform(background))
            explainer = shap.TreeExplainer(
                estimator,
                data=transformed_background,
                model_output="probability",
                feature_perturbation="interventional",
                feature_names=list(preprocessor.get_feature_names_out()),
            )
            transformed_names = list(preprocessor.get_feature_names_out())
            if len(transformed_names) != transformed_background.shape[1]:
                raise ValueError("Transformed feature names do not match the model input")
            self._explainer = explainer
            self._transformed_names = transformed_names
            self._feature_names = feature_names.copy()

    def explain(
        self,
        pipeline: Any,
        feature_names: list[str],
        dataset_path: Any,
        values: dict[str, Any],
    ) -> PredictionExplanation:
        self._initialize(pipeline, feature_names, dataset_path)
        assert self._explainer is not None
        assert self._transformed_names is not None

        forbidden = {"G3", "academic_risk"}
        if forbidden.intersection(feature_names) or forbidden.intersection(values):
            raise ValueError("Excluded target fields reached the explanation service")
        sample = pd.DataFrame(
            [{name: values[name] for name in feature_names}],
            columns=feature_names,
        )
        transformed = _dense(pipeline.named_steps["preprocessor"].transform(sample))
        estimator = pipeline.named_steps["classifier"]
        classes = list(estimator.classes_)
        if 1 not in classes:
            raise ValueError("The fitted classifier does not expose class 1")
        positive_index = classes.index(1)
        probability = float(estimator.predict_proba(transformed)[0, positive_index])
        shap_result = self._explainer(transformed)
        contributions = _class_one_values(
            shap_result.values,
            positive_index,
            len(self._transformed_names),
        )
        base_value = _class_one_base(shap_result.base_values, positive_index)
        reconstructed = base_value + float(contributions.sum())
        error = abs(reconstructed - probability)
        if error > 1e-4:
            raise ValueError(
                f"SHAP contributions do not reconstruct class-1 probability (error={error:.6g})"
            )

        aggregated = {name: 0.0 for name in feature_names}
        for transformed_name, contribution in zip(
            self._transformed_names, contributions, strict=True
        ):
            unprefixed = transformed_name.split("__", 1)[-1]
            matching = [
                name for name in feature_names
                if unprefixed == name or unprefixed.startswith(f"{name}_")
            ]
            if not matching:
                raise ValueError(f"Could not map transformed feature {transformed_name!r}")
            original = max(matching, key=len)
            aggregated[original] += float(contribution)

        ranked = sorted(aggregated.items(), key=lambda item: abs(item[1]), reverse=True)
        nonzero = [(name, amount) for name, amount in ranked if abs(amount) > 1e-9]
        if not nonzero:
            raise ValueError("No non-zero local feature contributions were returned")

        positive = [(name, amount) for name, amount in nonzero if amount > 0]
        negative = [(name, amount) for name, amount in nonzero if amount < 0]
        selected: list[tuple[str, float]] = []
        if positive and negative:
            selected.extend((positive[0], negative[0]))
        for pair in nonzero:
            if pair not in selected and len(selected) < 3:
                selected.append(pair)
        selected.sort(key=lambda item: abs(item[1]), reverse=True)

        factors = [
            ExplanationFactor(
                feature=name,
                feature_label=_feature_label(name),
                value=str(values[name]),
                direction="increases" if amount > 0 else "reduces" if amount < 0 else "neutral",
                contribution=amount,
            )
            for name, amount in selected
        ]

        positive_factors = [factor for factor in factors if factor.direction == "increases"]
        negative_factors = [factor for factor in factors if factor.direction == "reduces"]
        if positive_factors and negative_factors:
            summary = (
                f"{positive_factors[0].feature_label} ({positive_factors[0].value}) "
                f"increased the model's academic-risk estimate, while "
                f"{negative_factors[0].feature_label} ({negative_factors[0].value}) "
                "reduced it."
            )
        elif positive_factors:
            names = " and ".join(
                f"{item.feature_label} ({item.value})" for item in positive_factors[:2]
            )
            summary = f"{names} increased the model's academic-risk estimate."
        else:
            names = " and ".join(
                f"{item.feature_label} ({item.value})" for item in negative_factors[:2]
            )
            summary = f"{names} reduced the model's academic-risk estimate."

        return PredictionExplanation(
            available=True,
            summary=summary,
            factors=factors,
            baseline_probability=base_value,
            reconstructed_probability=reconstructed,
            reconstruction_error=error,
            disclaimer=DISCLAIMER,
        )


prediction_explanation_service = PredictionExplanationService()
