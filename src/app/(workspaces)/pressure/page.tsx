import PressureDashboard from '@/features/pressure/PressureDashboard';
import Workspace from '@/workspace/Workspace';

export const metadata = { title: 'Pressure replay | RIVERSIGHT' };

export default function Page() {
  return <Workspace title="Pressure replay" data={{ kind: 'simulated', text: '101 stored values from a sketch of pressure in a closed pipeline. Not river data, and its limits have no cited source.' }}><PressureDashboard /></Workspace>;
}
