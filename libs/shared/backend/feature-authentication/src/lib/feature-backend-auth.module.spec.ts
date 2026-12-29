import { OpenKingdomFeatureBackendAuthModule } from './feature-backend-auth.module';
import { DEFAULT_SESSION_OPTIONS, SESSION_OPTIONS } from './session.options';

function sessionOptions(
  ...args: Parameters<typeof OpenKingdomFeatureBackendAuthModule.forRoot>
) {
  const { providers } = OpenKingdomFeatureBackendAuthModule.forRoot(...args);
  const provider = providers?.find(
    (p) => 'provide' in p && p.provide === SESSION_OPTIONS
  );
  return (provider as { useValue: unknown }).useValue;
}

// Sign-in and sessions through the module are covered by
// sessions.integration.spec.ts.
describe('OpenKingdomFeatureBackendAuthModule', () => {
  it('needs no configuration', () => {
    expect(sessionOptions()).toEqual(DEFAULT_SESSION_OPTIONS);
  });

  it('keeps the defaults for options left out', () => {
    expect(sessionOptions({ session: { idleTimeoutMs: 1000 } })).toEqual({
      ...DEFAULT_SESSION_OPTIONS,
      idleTimeoutMs: 1000,
    });
  });

  // A NaN timeout would make every expiry check false: sessions never ending.
  it.each([NaN, 0, -1, Infinity])('refuses a timeout of %p', (value) => {
    expect(() => sessionOptions({ session: { idleTimeoutMs: value } })).toThrow(
      'idleTimeoutMs must be a positive number'
    );
    expect(() =>
      sessionOptions({ session: { absoluteLifetimeMs: value } })
    ).toThrow('absoluteLifetimeMs must be a positive number');
  });
});
