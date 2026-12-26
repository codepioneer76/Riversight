import { samplePredictions } from '@/data/mockPredictions';
import { ok } from '@/lib/api/http';
import { answer } from '@/server/route';

export function GET(request: Request) {
  return answer(request, () => ok({ modelsConnected: 0, count: samplePredictions.length, predictions: samplePredictions }));
}
