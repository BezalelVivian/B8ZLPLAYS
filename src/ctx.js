import { createContext, useContext } from 'react';
export const SettingsCtx = createContext({ settings: {}, toggle: () => {} });
export const useSettings = () => useContext(SettingsCtx);
