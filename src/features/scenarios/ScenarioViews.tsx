'use client';
import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import ToggleGroup from '@/components/ui/ToggleGroup';
import Decisions from './Decisions';
import Risks from './Risks';
import ScenarioLab from './ScenarioLab';

const VIEWS = [{ value: 'scenarios', label: 'Scenarios' }, { value: 'decisions', label: 'Decisions' }, { value: 'risks', label: 'Risks' }] as const;
type View = (typeof VIEWS)[number]['value'];
/** What if, what follows from it, and what could go wrong. */
export default function ScenarioViews() {
  const asked = useSearchParams().get('view'), [view, setView] = useState<View>(VIEWS.find((v) => v.value === asked)?.value ?? 'scenarios');
  const tabs = <ToggleGroup label="View" options={VIEWS} selected={[view]} onToggle={setView} />;
  return view === 'decisions' ? <Decisions tabs={tabs} /> : view === 'risks' ? <Risks tabs={tabs} /> : <ScenarioLab tabs={tabs} />;
}
