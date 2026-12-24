import { samplePredictions } from '@/data/mockPredictions';
import { handle, ok } from '@/lib/api/http';

export function GET() {
  return handle(() => ok({ modelsConnected: 0, count: samplePredictions.length, predictions: samplePredictions }));
}
