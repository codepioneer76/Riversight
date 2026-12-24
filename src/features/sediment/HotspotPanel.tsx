import Panel from '@/components/ui/Panel';
import Status, { type Tone } from '@/components/ui/Status';
import { Cell, RowHead, Table } from '@/components/ui/Table';
import { sedimentZones } from '@/data/riverGeoJSON';

const zones = [...sedimentZones].sort((a, b) => b.riskScore - a.riskScore);
const TONES: Record<(typeof zones)[number]['severity'], Tone> = { critical: 'crit', high: 'warn', moderate: 'info', low: 'ok' };

export default function HotspotPanel() {
  return (
    <Panel flush className="h-full" title="Sample sediment zones" description="Fixed sample values with no survey behind them">
      <Table inset caption="Sample sediment zones" columns={[{ label: 'Zone' }, { label: 'Sample level' }, { label: 'Score of 100', numeric: true }, { label: 'Rate (mm/yr)', numeric: true }]}>
        {zones.map((z) => (
          <tr key={z.id} className="h-14">
            <RowHead>{z.name}</RowHead>
            <Cell><Status tone={TONES[z.severity]}><span className="capitalize">{z.severity}</span></Status></Cell>
            <Cell numeric>{z.riskScore}</Cell>
            <Cell numeric>{z.accumulationRate.toFixed(1)}</Cell>
          </tr>
        ))}
      </Table>
    </Panel>
  );
}
