import { createContext, useContext, useMemo, useState } from 'react';
import { initialDemoData } from '../data/sampleData.js';

const DemoDataContext = createContext(null);

function createInitialState() {
  return structuredClone(initialDemoData);
}

export function DemoDataProvider({ children }) {
  const [demoData, setDemoData] = useState(createInitialState);
  const resetDemoData = () => setDemoData(createInitialState());
  const value = useMemo(() => ({ demoData, setDemoData, resetDemoData }), [demoData]);

  return <DemoDataContext.Provider value={value}>{children}</DemoDataContext.Provider>;
}

export function useDemoData() {
  const value = useContext(DemoDataContext);
  if (!value) {
    throw new Error('useDemoData must be used inside DemoDataProvider.');
  }
  return value;
}
