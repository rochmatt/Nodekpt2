'use client';

import { createContext, useContext } from 'react';

const DesignEditorContext = createContext(false);

// Enabled inside the authenticated design preview after its admin checks pass.
export function DesignEditorProvider({ children }) {
  return <DesignEditorContext.Provider value={true}>{children}</DesignEditorContext.Provider>;
}

export function useDesignEditor() {
  return useContext(DesignEditorContext);
}
