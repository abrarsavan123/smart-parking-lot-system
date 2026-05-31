/**
 * AsyncMutex — a promise-based mutual exclusion lock.
 *
 * JavaScript is single-threaded, so in-memory state mutations are
 * naturally atomic within a synchronous block. However, when operations
 * involve async work (I/O, simulated DB writes, network calls), two
 * concurrent async flows can interleave and create race conditions.
 *
 * This mutex ensures that only ONE async caller can hold the lock at a
 * time. Others queue up and execute in FIFO order after the lock is released.
 *
 * Usage:
 *   const release = await mutex.acquire();
 *   try {
 *     // critical section
 *   } finally {
 *     release();
 *   }
 *
 * Implementation notes:
 *   - acquire() returns a Promise that resolves with a `release` function.
 *   - The queue holds resolve functions. When _release() is called, it
 *     directly resolves the next waiter's Promise (passing a new release fn),
 *     keeping the lock "held" without ever setting _locked = false first.
 *   - This avoids the re-entrancy bug where a queued tryAcquire sees
 *     _locked === true because _release set it false, then a different
 *     execution context sets it true again before the queue drains.
 */
class AsyncMutex {
  constructor() {
    this._locked = false;
    /** @type {Array<(release: Function) => void>} */
    this._queue = [];
  }

  /**
   * Acquire the lock.
   * @returns {Promise<Function>} resolves to a release() function
   */
  acquire() {
    return new Promise((resolve) => {
      if (!this._locked) {
        // Lock is free — grab it immediately
        this._locked = true;
        resolve(() => this._release());
      } else {
        // Lock is held — join the FIFO queue
        this._queue.push(resolve);
      }
    });
  }

  /**
   * Release the lock. If there are waiters, hand the lock directly to the
   * next one (without ever going through an unlocked state).
   */
  _release() {
    if (this._queue.length > 0) {
      // Hand lock to next waiter — _locked stays true
      const nextResolve = this._queue.shift();
      nextResolve(() => this._release());
    } else {
      this._locked = false;
    }
  }

  get isLocked() {
    return this._locked;
  }
}

module.exports = AsyncMutex;
