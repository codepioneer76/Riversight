import PredictionTable from '@/features/predictions/PredictionTable';
import Workspace from '@/workspace/Workspace';

export const metadata = { title: 'Model output layouts | RIVERSIGHT' };

export default function Page() {
  return <Workspace title="Model output layouts" data={{ kind: 'simulated', text: 'Fixed sample records. No model is trained or connected, so no accuracy is shown. Nothing here is a forecast.' }}><PredictionTable /></Workspace>;
}
