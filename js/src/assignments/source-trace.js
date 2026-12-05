/** Bounded phases for the opt-in source reader diagnostics. */
export const traceAssignmentSource = (phase, details = {}) => {
  if (process.env.FORMS_SOURCE_DEBUG === '1') {
    console.debug('[forms-source]', phase, details);
  }
};
