/** True in the one-page test build (`npm run build:demo`): phone + TV side by side. */
export const DEMO = import.meta.env.MODE === 'demo';
/** True in the Claude artifact build (`npm run build:artifact`): two devices, synced through Claude. */
export const ARTIFACT = import.meta.env.MODE === 'artifact';
