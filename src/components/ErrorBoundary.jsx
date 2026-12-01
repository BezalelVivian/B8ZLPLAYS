import { Component } from 'react';

// If anything crashes while drawing (for example junk data from another phone),
// show a friendly screen with a way home instead of a blank page.
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidUpdate(prev) {
    if (prev.resetKey !== this.props.resetKey && this.state.failed) this.setState({ failed: false });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section className="screen">
        <div className="center">
          <h2 className="bigtxt bad">Something went wrong</h2>
          <p className="hint">The game hit a problem. Your scores are safe.</p>
          <button className="btn wide" onClick={() => { this.setState({ failed: false }); this.props.onHome(); }}>Back to home</button>
        </div>
      </section>
    );
  }
}
