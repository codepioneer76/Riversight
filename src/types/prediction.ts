/** A sample record that shows how a model output could be displayed. No model produces it. */
export interface SamplePrediction {
  id: string;
  title: string;
  description: string;
  sampleLevel: 'low' | 'moderate' | 'high';
  predictedValue: number;
  currentValue: number;
  unit: string;
  horizon: string;
  intendedModel: string;
  factors: PredictionFactor[];
}

export interface PredictionFactor {
  name: string;
  value: number;
  unit: string;
}
