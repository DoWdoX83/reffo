/** Cookie set when the "Bien démarrer" checklist is hidden for an organization. */
export const gettingStartedCookie = (organizationId: string) =>
  `reffo_getting_started_hidden_${organizationId}`;
