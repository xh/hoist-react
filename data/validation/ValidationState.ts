export const ValidationState = Object.freeze({
    Unknown: 'Unknown',
    NotValid: 'NotValid',
    Valid: 'Valid'
});
// eslint-disable-next-line
export type ValidationState = (typeof ValidationState)[keyof typeof ValidationState];
