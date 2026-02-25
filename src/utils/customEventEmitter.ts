/**
 * Browser-compatible EventEmitter implementation
 * Replaces Node.js events module for client-side compatibility
 */

type EventListener = (...args: any[]) => void;

export class CustomEventEmitter {
  private events: Map<string, EventListener[]> = new Map();

  /**
   * Add a listener for the given event
   */
  on(event: string, listener: EventListener): this {
    if (!event || typeof event !== 'string' || typeof listener !== 'function') {
      console.warn('Invalid event name or listener provided to EventEmitter.on');
      return this;
    }
    
    if (!this.events.has(event)) {
      this.events.set(event, []);
    }
    
    const listeners = this.events.get(event)!;
    // Prevent duplicate listeners
    if (!listeners.includes(listener)) {
      listeners.push(listener);
    }
    return this;
  }

  /**
   * Add a one-time listener for the given event
   */
  once(event: string, listener: EventListener): this {
    if (!event || typeof event !== 'string' || typeof listener !== 'function') {
      console.warn('Invalid event name or listener provided to EventEmitter.once');
      return this;
    }
    
    const onceWrapper = (...args: any[]) => {
      this.off(event, onceWrapper);
      try {
        listener(...args);
      } catch (error) {
        console.error(`Error in once listener for "${event}":`, error);
      }
    };
    return this.on(event, onceWrapper);
  }

  /**
   * Remove a listener for the given event
   */
  off(event: string, listener?: EventListener): this {
    if (!event || typeof event !== 'string') {
      console.warn('Invalid event name provided to EventEmitter.off');
      return this;
    }
    
    if (!this.events.has(event)) {
      return this;
    }

    if (!listener) {
      // Remove all listeners for this event
      this.events.delete(event);
      return this;
    }

    const listeners = this.events.get(event);
    if (!listeners) {
      return this;
    }
    
    const index = listeners.indexOf(listener);
    if (index !== -1) {
      listeners.splice(index, 1);
    }

    // Remove the event key if no listeners remain
    if (listeners.length === 0) {
      this.events.delete(event);
    }

    return this;
  }

  /**
   * Emit an event with optional arguments
   */
  emit(event: string, ...args: any[]): boolean {
    if (!event || typeof event !== 'string') {
      console.warn('Invalid event name provided to EventEmitter.emit');
      return false;
    }
    
    if (!this.events.has(event)) {
      return false;
    }

    const listeners = this.events.get(event)!.slice(); // Copy array to avoid issues if listeners are modified during iteration
    
    for (const listener of listeners) {
      try {
        listener(...args);
      } catch (error) {
        console.error(`Error in event listener for "${event}":`, error);
      }
    }

    return listeners.length > 0;
  }

  /**
   * Get the number of listeners for a given event
   */
  listenerCount(event: string): number {
    if (!event || typeof event !== 'string') {
      return 0;
    }
    return this.events.get(event)?.length || 0;
  }

  /**
   * Get all event names that have listeners
   */
  eventNames(): string[] {
    return Array.from(this.events.keys());
  }

  /**
   * Remove all listeners for all events
   */
  removeAllListeners(event?: string): this {
    if (event && typeof event === 'string') {
      this.events.delete(event);
    } else if (!event) {
      this.events.clear();
    }
    return this;
  }
}

// Create a singleton instance for use throughout the application
export const dataEmitter = new CustomEventEmitter();