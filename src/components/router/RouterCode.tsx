import { useState } from 'react';
import { ProductMark, modelMaker } from '@tangle-network/ui/primitives';
import type { RouterModel } from '../../data/router-models.mjs';
import ProgramTabs, { ProgramChoice } from '../site/ProgramTabs';
import openai from '../../../scripts/examples-typecheck/router/openai.mts?raw';
import python from '../../../scripts/examples-typecheck/router/openai_client.py?raw';
import anthropic from '../../../scripts/examples-typecheck/router/anthropic.mts?raw';

// Whole programs, typechecked against both SDKs. Choosing a model changes only the line that names it.
const programs = [
  { id: 'openai', name: 'OpenAI SDK', source: openai },
  { id: 'openai-python', name: 'Python', source: python, language: 'python' as const },
  { id: 'anthropic', name: 'Anthropic SDK', source: anthropic },
];
const MODEL = 'google/gemini-4-argon';

export default function RouterCode({ models }: { models: RouterModel[] }) {
  const [model, setModel] = useState(models[0].id);
  return (
    <ProgramTabs label="SDK" programs={programs.map((p) => ({ ...p, source: p.source.replace(MODEL, model) }))}>
      {() => <ProgramChoice label="Choose the model" value={model} onChange={setModel}
        options={models.map(({ id, name, ownKey }) => ({ id, name, note: ownKey && 'with your own key', mark: <ProductMark name={modelMaker(id)} size={26} decorative /> }))} />}
    </ProgramTabs>
  );
}
