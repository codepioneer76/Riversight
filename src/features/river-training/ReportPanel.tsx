'use client';
import { useMemo } from 'react';
import { Download, Printer } from 'lucide-react';
import Button from '@/components/ui/Button';
import { siteConfig } from '@/config/siteConfig';
import { buildReport, type CalculationResult, type CaseReport, type MethodologyDefinition, type Scenario } from '@/lib/river-training';
import { downloadText, fileName } from '@/lib/download';

interface ReportPanelProps {
  scenario: Scenario;
  method: MethodologyDefinition;
  result: CalculationResult;
  verification: CaseReport[];
}

export default function ReportPanel({ scenario, method, result, verification }: ReportPanelProps) {
  // Dated from the last edit, so the same scenario always gives the same report.
  const text = useMemo(
    () => buildReport({ scenario, methodology: method, result, verification, dataChangedAt: scenario.updatedAt, appVersion: siteConfig.version, attribution: siteConfig.attribution }),
    [scenario, method, result, verification],
  );
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <Button variant="primary" onClick={() => downloadText(fileName(scenario.name, 'md'), text, 'text/markdown')}><Download size={16} aria-hidden />Download as Markdown</Button>
        <Button onClick={() => window.print()}><Printer size={16} aria-hidden />Print</Button>
      </div>
      <pre tabIndex={0} aria-label="Report preview" className="print-area type-equation max-h-[34rem] overflow-auto whitespace-pre-wrap rounded-control border border-line bg-canvas p-5 text-ink">{text}</pre>
    </div>
  );
}
