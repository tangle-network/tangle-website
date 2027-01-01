import { useState } from 'react';
import { SegmentedControl } from '@tangle-network/ui/primitives';

/** Shows one language in every example on the page. Without JavaScript the page shows TypeScript. */
export default function RunloopLanguage() {
  const [language, setLanguage] = useState('ts');
  const choose = (next: string) => {
    setLanguage(next);
    document.getElementById('runloop')?.setAttribute('data-language', next);
  };
  return <SegmentedControl aria-label="Language" value={language} onValueChange={choose}
    options={[{ value: 'ts', label: 'TypeScript' }, { value: 'py', label: 'Python' }]} />;
}
