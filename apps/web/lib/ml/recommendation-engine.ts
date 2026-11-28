/**
 * Deterministic ML/DL model recommendation engine.
 * Transparent rule-based scoring — NO AI API, no external service.
 */

import type { ModelRecommendationContext, ModelRecommendation, ModelRole } from "@/lib/domain/types";

export interface ModelDefinition {
  id: string;
  name: string;
  family: string;
  description: string;
  officialDocUrl: string;
  requiredPackages: string[];
  minSamples: number;
  supportsModalities: string[];
  supportsTimeSeries: boolean;
  supportsFields: boolean;
  supportsGraphs: boolean;
  requiresGPU: boolean;
  interpretable: boolean;
  physicsAware: boolean;
  computeTier: "low" | "medium" | "high" | "very_high";
}

export const MODEL_REGISTRY: Record<string, ModelDefinition> = {
  mean_baseline: {
    id: "mean_baseline",
    name: "Mean / Median Baseline",
    family: "baseline",
    description: "Constant prediction using training set mean or median. Required starting point for all regression tasks.",
    officialDocUrl: "https://scikit-learn.org/stable/modules/generated/sklearn.dummy.DummyRegressor.html",
    requiredPackages: ["scikit-learn"],
    minSamples: 5,
    supportsModalities: ["scalar"],
    supportsTimeSeries: false,
    supportsFields: false,
    supportsGraphs: false,
    requiresGPU: false,
    interpretable: true,
    physicsAware: false,
    computeTier: "low",
  },
  linear_regression: {
    id: "linear_regression",
    name: "Linear / Ridge Regression",
    family: "classical_ml",
    description: "Linear model with optional L2 regularization. Interpretable baseline for scalar outputs.",
    officialDocUrl: "https://scikit-learn.org/stable/modules/linear_model.html",
    requiredPackages: ["scikit-learn"],
    minSamples: 10,
    supportsModalities: ["scalar"],
    supportsTimeSeries: false,
    supportsFields: false,
    supportsGraphs: false,
    requiresGPU: false,
    interpretable: true,
    physicsAware: false,
    computeTier: "low",
  },
  random_forest: {
    id: "random_forest",
    name: "Random Forest",
    family: "classical_ml",
    description: "Ensemble of decision trees. Robust to outliers, handles nonlinearity, provides feature importance.",
    officialDocUrl: "https://scikit-learn.org/stable/modules/ensemble.html#random-forests",
    requiredPackages: ["scikit-learn"],
    minSamples: 20,
    supportsModalities: ["scalar"],
    supportsTimeSeries: false,
    supportsFields: false,
    supportsGraphs: false,
    requiresGPU: false,
    interpretable: true,
    physicsAware: false,
    computeTier: "low",
  },
  gradient_boosting: {
    id: "gradient_boosting",
    name: "Gradient Boosting (HistGBR)",
    family: "classical_ml",
    description: "Histogram-based gradient boosting for tabular CFD parameter sweeps.",
    officialDocUrl: "https://scikit-learn.org/stable/modules/generated/sklearn.ensemble.HistGradientBoostingRegressor.html",
    requiredPackages: ["scikit-learn"],
    minSamples: 30,
    supportsModalities: ["scalar"],
    supportsTimeSeries: false,
    supportsFields: false,
    supportsGraphs: false,
    requiresGPU: false,
    interpretable: false,
    physicsAware: false,
    computeTier: "low",
  },
  gaussian_process: {
    id: "gaussian_process",
    name: "Gaussian Process Regression",
    family: "classical_ml",
    description: "Provides calibrated uncertainty estimates. Best for small datasets (< 500 samples) with smooth outputs.",
    officialDocUrl: "https://scikit-learn.org/stable/modules/gaussian_process.html",
    requiredPackages: ["scikit-learn"],
    minSamples: 5,
    supportsModalities: ["scalar"],
    supportsTimeSeries: false,
    supportsFields: false,
    supportsGraphs: false,
    requiresGPU: false,
    interpretable: true,
    physicsAware: false,
    computeTier: "medium",
  },
  mlp_tabular: {
    id: "mlp_tabular",
    name: "MLP (Tabular)",
    family: "deep_learning_tabular",
    description: "Multilayer perceptron for scalar/tabular data when classical ML is insufficient.",
    officialDocUrl: "https://pytorch.org/docs/stable/nn.html",
    requiredPackages: ["torch"],
    minSamples: 100,
    supportsModalities: ["scalar"],
    supportsTimeSeries: false,
    supportsFields: false,
    supportsGraphs: false,
    requiresGPU: false,
    interpretable: false,
    physicsAware: false,
    computeTier: "medium",
  },
  lstm_gru: {
    id: "lstm_gru",
    name: "LSTM / GRU (Time Series)",
    family: "time_series",
    description: "Recurrent networks for sequential probe histories and force coefficient time series.",
    officialDocUrl: "https://pytorch.org/docs/stable/nn.html#lstm",
    requiredPackages: ["torch"],
    minSamples: 50,
    supportsModalities: ["scalar", "time_series"],
    supportsTimeSeries: true,
    supportsFields: false,
    supportsGraphs: false,
    requiresGPU: false,
    interpretable: false,
    physicsAware: false,
    computeTier: "medium",
  },
  dmd: {
    id: "dmd",
    name: "Dynamic Mode Decomposition (DMD)",
    family: "reduced_order",
    description: "Data-driven modal analysis for unsteady flows. Extracts dominant frequencies and growth rates.",
    officialDocUrl: "https://pydmd.github.io/PyDMD/",
    requiredPackages: ["pydmd"],
    minSamples: 20,
    supportsModalities: ["time_series", "spatial_field"],
    supportsTimeSeries: true,
    supportsFields: true,
    supportsGraphs: false,
    requiresGPU: false,
    interpretable: true,
    physicsAware: false,
    computeTier: "low",
  },
  pod: {
    id: "pod",
    name: "Proper Orthogonal Decomposition (POD/SVD)",
    family: "reduced_order",
    description: "Energy-optimal spatial basis extraction for ROM and field reconstruction.",
    officialDocUrl: "https://numpy.org/doc/stable/reference/generated/numpy.linalg.svd.html",
    requiredPackages: ["numpy", "scipy"],
    minSamples: 10,
    supportsModalities: ["spatial_field"],
    supportsTimeSeries: true,
    supportsFields: true,
    supportsGraphs: false,
    requiresGPU: false,
    interpretable: true,
    physicsAware: false,
    computeTier: "low",
  },
  sindy: {
    id: "sindy",
    name: "SINDy (Sparse Dynamics Identification)",
    family: "reduced_order",
    description: "Discovers sparse governing equations from time-series data.",
    officialDocUrl: "https://pysindy.readthedocs.io/en/stable/",
    requiredPackages: ["pysindy"],
    minSamples: 50,
    supportsModalities: ["time_series"],
    supportsTimeSeries: true,
    supportsFields: false,
    supportsGraphs: false,
    requiresGPU: false,
    interpretable: true,
    physicsAware: true,
    computeTier: "low",
  },
  cnn_unet: {
    id: "cnn_unet",
    name: "CNN / U-Net (Structured Grid Fields)",
    family: "spatial_cnn",
    description: "Convolutional networks for structured-grid field prediction.",
    officialDocUrl: "https://pytorch.org/docs/stable/nn.html",
    requiredPackages: ["torch"],
    minSamples: 100,
    supportsModalities: ["spatial_field"],
    supportsTimeSeries: false,
    supportsFields: true,
    supportsGraphs: false,
    requiresGPU: true,
    interpretable: false,
    physicsAware: false,
    computeTier: "high",
  },
  fno: {
    id: "fno",
    name: "Fourier Neural Operator (FNO)",
    family: "spatial_cnn",
    description: "Resolution-invariant operator learning on structured grids.",
    officialDocUrl: "https://neuraloperator.github.io/dev/",
    requiredPackages: ["torch", "neuraloperator"],
    minSamples: 500,
    supportsModalities: ["spatial_field"],
    supportsTimeSeries: false,
    supportsFields: true,
    supportsGraphs: false,
    requiresGPU: true,
    interpretable: false,
    physicsAware: false,
    computeTier: "very_high",
  },
  gnn_meshgraphnet: {
    id: "gnn_meshgraphnet",
    name: "GNN / MeshGraphNet (Unstructured Mesh)",
    family: "graph_neural_network",
    description: "Graph neural network operating directly on unstructured meshes.",
    officialDocUrl: "https://pytorch-geometric.readthedocs.io/",
    requiredPackages: ["torch", "torch-geometric"],
    minSamples: 200,
    supportsModalities: ["spatial_field"],
    supportsTimeSeries: false,
    supportsFields: true,
    supportsGraphs: true,
    requiresGPU: true,
    interpretable: false,
    physicsAware: false,
    computeTier: "very_high",
  },
  pinn: {
    id: "pinn",
    name: "Physics-Informed Neural Network (PINN)",
    family: "physics_informed",
    description: "Encodes verified PDE residuals in loss function for forward/inverse PDE tasks.",
    officialDocUrl: "https://deepxde.readthedocs.io/en/latest/",
    requiredPackages: ["torch", "deepxde"],
    minSamples: 1,
    supportsModalities: ["scalar", "spatial_field"],
    supportsTimeSeries: true,
    supportsFields: true,
    supportsGraphs: false,
    requiresGPU: false,
    interpretable: false,
    physicsAware: true,
    computeTier: "high",
  },
};

export function recommendModels(ctx: ModelRecommendationContext): ModelRecommendation[] {
  const recommendations: ModelRecommendation[] = [];

  for (const [modelId, model] of Object.entries(MODEL_REGISTRY)) {
    const reasons: string[] = [];
    const cautions: string[] = [];
    const prerequisites: string[] = [...model.requiredPackages];
    let score = 0;
    let role: ModelRole = "not_recommended";

    const sampleCount = ctx.independentCaseCount ?? ctx.snapshotCount ?? ctx.timeSeriesCount ?? 0;
    if (sampleCount > 0 && sampleCount < model.minSamples) {
      cautions.push(`Insufficient data: model needs >=${model.minSamples} independent samples, only ${sampleCount} available`);
      score -= 50;
    } else if (sampleCount >= model.minSamples) {
      score += 10;
    }

    const needsTimeSeries = ctx.temporalSampling !== "steady" && (ctx.timeSeriesCount ?? 0) > 0;
    const needsFields = ctx.outputModality.includes("spatial_field");
    const needsGraph = ctx.meshType === "unstructured" && needsFields;

    if (needsTimeSeries && !model.supportsTimeSeries && model.family !== "baseline") {
      role = "not_recommended";
      reasons.push("Does not support time-series data");
    }
    if (needsFields && !model.supportsFields && model.family !== "baseline") {
      role = "not_recommended";
      reasons.push("Does not support spatial field prediction");
    }
    if (needsGraph && !model.supportsGraphs && model.supportsFields) {
      cautions.push("Unstructured mesh requires graph-aware model; this model assumes structured data");
    }

    if (model.requiresGPU && !ctx.compute.gpuAvailable) {
      cautions.push("Model requires GPU; CPU training will be slow");
      score -= 20;
    }

    const n = ctx.independentCaseCount ?? 0;
    if (model.family === "deep_learning_tabular" && n > 0 && n < 100) {
      cautions.push("MLP underperforms classical ML for <100 independent CFD cases; prefer tree ensembles or Gaussian Process");
      score -= 30;
    }
    if (model.family === "baseline") {
      score += 40;
      reasons.push("Required baseline — compare all models against this");
    }
    if (model.interpretable) {
      score += 10;
      reasons.push("Interpretable model — suitable for research reporting");
    }
    if (model.physicsAware && ctx.physicsConstraints.length > 0) {
      score += 20;
      reasons.push("Physics-aware model — encodes governing equation constraints");
    }

    if (ctx.researchGoal.includes("predict_scalars") && model.supportsModalities.includes("scalar")) {
      score += 15;
      reasons.push("Aligned with scalar prediction research goal");
    }
    if (ctx.researchGoal.includes("predict_fields") && model.supportsFields) {
      score += 15;
      reasons.push("Aligned with field prediction research goal");
    }
    if (ctx.researchGoal.includes("discover_modes") && (model.id === "pod" || model.id === "dmd" || model.id === "sindy")) {
      score += 30;
      reasons.push("Optimal for modal/dynamics discovery");
    }
    if (ctx.researchGoal.includes("quantify_uncertainty") && model.id === "gaussian_process") {
      score += 25;
      reasons.push("Gaussian Process provides calibrated uncertainty estimates");
    }

    if (role !== "not_recommended") {
      if (score >= 45) role = "recommended";
      else if (score >= 10) role = "advanced";
      else role = "not_recommended";
    }

    if (model.family === "baseline") role = "baseline";

    recommendations.push({
      modelId,
      role,
      score,
      reasons,
      prerequisites,
      cautions,
      expectedDataShape: model.supportsModalities.join(", "),
      evidence: [model.officialDocUrl],
    });
  }

  return recommendations.sort((a, b) => {
    if (a.role === "baseline" && b.role !== "baseline") return -1;
    if (b.role === "baseline" && a.role !== "baseline") return 1;
    return b.score - a.score;
  });
}
