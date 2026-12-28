/**
 * SAMPLE prediction records. No model exists in this project. The confidence,
 * accuracy, version and training-date values in the original file had no basis
 * and were removed.
 */
import type { SamplePrediction } from '@/types/prediction';

export const samplePredictions: SamplePrediction[] = [
  {
    id: 'pred-001', title: 'LAD reduction', description: 'How a forecast of falling Least Available Depth could be shown.',
    sampleLevel: 'moderate', currentValue: 3.5, predictedValue: 2.2, unit: 'm', horizon: '7 days', intendedModel: 'Time-series model (LSTM proposed)',
    factors: [
      { name: 'Sediment concentration', value: 450, unit: 'mg/L' },
      { name: 'Flow velocity', value: 0.9, unit: 'm/s' },
      { name: 'Upstream discharge', value: 1650, unit: 'm³/s' },
    ],
  },
  {
    id: 'pred-002', title: 'Sediment concentration rise', description: 'How a deposition-related forecast could be shown.',
    sampleLevel: 'high', currentValue: 350, predictedValue: 680, unit: 'mg/L', horizon: '14 days', intendedModel: 'Gradient boosting proposed',
    factors: [
      { name: 'Flow direction change', value: 35, unit: '°' },
      { name: 'Velocity reduction', value: 0.4, unit: 'm/s' },
      { name: 'Particle size', value: 0.15, unit: 'mm' },
    ],
  },
  {
    id: 'pred-003', title: 'Navigation hazard', description: 'How a probability output could be shown.',
    sampleLevel: 'moderate', currentValue: 15, predictedValue: 42, unit: '%', horizon: '30 days', intendedModel: 'Classifier proposed',
    factors: [
      { name: 'Projected LAD', value: 2.1, unit: 'm' },
      { name: 'Channel narrowing', value: 12, unit: '%' },
    ],
  },
  {
    id: 'pred-004', title: 'Dredging volume', description: 'How a volume estimate could be shown. Not a dredging recommendation.',
    sampleLevel: 'high', currentValue: 0, predictedValue: 15000, unit: 'm³', horizon: '21 days', intendedModel: 'Not selected',
    factors: [
      { name: 'Accumulated volume', value: 12500, unit: 'm³' },
      { name: 'Projected depth', value: 1.3, unit: 'm' },
    ],
  },
  {
    id: 'pred-005', title: 'Anomaly score', description: 'How an anomaly detector output could be shown.',
    sampleLevel: 'low', currentValue: 1.8, predictedValue: 3.2, unit: 'σ', horizon: '24 hours', intendedModel: 'Autoencoder proposed',
    factors: [
      { name: 'Turbidity z-score', value: 2.8, unit: 'σ' },
      { name: 'Velocity deviation', value: -1.5, unit: 'σ' },
    ],
  },
];
