/**
 * Neutral product illustration for the sign-in page. Pure CSS shapes —
 * intentionally contains no real school names, numbers or branding data.
 * Swap for a real screenshot later by replacing this component's usage.
 */
export default function LoginDashboardMockup() {
  return (
    <div className="ac-login-mock" aria-hidden="true">
      <div className="ac-login-mock-bar">
        <span className="ac-login-mock-dots"><i /><i /><i /></span>
        <span className="ac-login-mock-url">portal.acadivo.app</span>
      </div>
      <div className="ac-login-mock-body">
        <div className="ac-login-mock-side">
          <span className="ac-login-mock-logo" />
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} className={`ac-login-mock-nav${i === 0 ? " is-active" : ""}`} />
          ))}
        </div>
        <div className="ac-login-mock-main">
          <div className="ac-login-mock-tiles">
            {[0, 1, 2].map((i) => (
              <div key={i} className="ac-login-mock-tile">
                <span className="ac-login-mock-tile-bar" />
                <span className={`ac-login-mock-tile-num${i === 0 ? " is-accent" : ""}`} />
              </div>
            ))}
          </div>
          <div className="ac-login-mock-rows">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="ac-login-mock-row">
                <span className="ac-login-mock-avatar" />
                <span className="ac-login-mock-line ac-login-mock-line--name" />
                <span className="ac-login-mock-line" />
                <span className="ac-login-mock-chip" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
