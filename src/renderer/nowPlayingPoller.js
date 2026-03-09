export function createNowPlayingPoller({ intervalMs = 2000, onPoll }) {
  let timerId = null;
  let inFlight = null;

  async function runPoll() {
    if (inFlight) {
      return inFlight;
    }

    inFlight = (async () => {
      try {
        await onPoll();
      } finally {
        inFlight = null;
      }
    })();

    return inFlight;
  }

  return {
    async refreshNow() {
      await runPoll();
    },
    start() {
      if (timerId) return;
      runPoll();
      timerId = window.setInterval(runPoll, intervalMs);
    },
    stop() {
      if (!timerId) return;
      window.clearInterval(timerId);
      timerId = null;
    },
  };
}
