/**
 * `IClock` abstracts "now" so use cases can be tested deterministically
 * by injecting a fake clock. Without this, every use case that checks
 * expiry / lockout / overdue becomes an integration test.
 */
export interface IClock {
  now(): Date;
}

export const SYSTEM_CLOCK: IClock = {
  now: () => new Date(),
};
