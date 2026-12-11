import React from 'react';

export function Hero() {
  return (
    <section className="hero">
      <h1>Unleash Seamless Next-Level Synergy to Revolutionize Your Revenue</h1>
      <p>
        We are building an innovative all-in-one solution to unlock the power of data-driven insights.
      </p>
      <div className="cta-row">
        <a href="/start-trial" className="btn primary">Get Started</a>
        <button type="button" className="btn">Learn More</button>
      </div>
      <img src="/hero.png" />
    </section>
  );
}
