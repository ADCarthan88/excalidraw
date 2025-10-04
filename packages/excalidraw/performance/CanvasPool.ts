/**
 * Canvas Pool Manager
 * 
 * Manages a pool of canvas contexts to reduce allocation overhead
 * and improve performance for temporary rendering operations.
 */

import type { PooledCanvas } from './types';

export class CanvasPool {
  private pool: Map<string, PooledCanvas[]> = new Map();
  private inUseCanvases = new Set<HTMLCanvasElement>();
  private readonly maxPoolSize: number;
  private readonly maxAge: number; // milliseconds
  private cleanupInterval: number | null = null;

  constructor(maxPoolSize: number = 20, maxAge: number = 300000) { // 5 minutes
    this.maxPoolSize = maxPoolSize;
    this.maxAge = maxAge;
    this.startCleanupTimer();
  }

  /**
   * Acquire a canvas from the pool or create a new one
   */
  acquire(width: number, height: number, options?: CanvasRenderingContext2DSettings): PooledCanvas {
    const key = this.getPoolKey(width, height, options);
    const pool = this.pool.get(key) || [];
    
    // Try to find an available canvas
    for (const pooledCanvas of pool) {
      if (!pooledCanvas.inUse) {
        pooledCanvas.inUse = true;
        pooledCanvas.lastUsed = Date.now();
        this.inUseCanvases.add(pooledCanvas.canvas);
        
        // Clear the canvas
        pooledCanvas.context.clearRect(0, 0, width, height);
        
        return pooledCanvas;
      }
    }

    // Create new canvas if pool is empty or all are in use
    const canvas = this.createCanvas(width, height);
    const context = canvas.getContext('2d', options);
    
    if (!context) {
      throw new Error('Failed to create 2D rendering context');
    }

    const pooledCanvas: PooledCanvas = {
      canvas,
      context,
      inUse: true,
      created: Date.now(),
      lastUsed: Date.now()
    };

    this.inUseCanvases.add(canvas);
    
    // Add to pool if there's space
    if (pool.length < this.maxPoolSize) {
      pool.push(pooledCanvas);
      this.pool.set(key, pool);
    }

    return pooledCanvas;
  }

  /**
   * Release a canvas back to the pool
   */
  release(pooledCanvas: PooledCanvas): void {
    if (!pooledCanvas.inUse) {
      console.warn('Attempting to release canvas that is not in use');
      return;
    }

    pooledCanvas.inUse = false;
    pooledCanvas.lastUsed = Date.now();
    this.inUseCanvases.delete(pooledCanvas.canvas);

    // Clear the canvas for reuse
    const { width, height } = pooledCanvas.canvas;
    pooledCanvas.context.clearRect(0, 0, width, height);
    pooledCanvas.context.resetTransform();
  }

  /**
   * Get pool statistics
   */
  getStatistics() {
    let totalCanvases = 0;
    let inUseCount = 0;
    let availableCount = 0;

    for (const pool of this.pool.values()) {
      totalCanvases += pool.length;
      for (const canvas of pool) {
        if (canvas.inUse) {
          inUseCount++;
        } else {
          availableCount++;
        }
      }
    }

    return {
      totalCanvases,
      inUseCount,
      availableCount,
      poolCount: this.pool.size,
      memoryEstimate: totalCanvases * 1024 * 1024 // Rough estimate: 1MB per canvas
    };
  }

  /**
   * Warm up the pool with commonly used canvas sizes
   */
  warmUp(commonSizes: Array<{ width: number; height: number; count: number }>): void {
    for (const { width, height, count } of commonSizes) {
      const key = this.getPoolKey(width, height);
      const pool = this.pool.get(key) || [];
      
      for (let i = 0; i < count && pool.length < this.maxPoolSize; i++) {
        const canvas = this.createCanvas(width, height);
        const context = canvas.getContext('2d');
        
        if (context) {
          pool.push({
            canvas,
            context,
            inUse: false,
            created: Date.now(),
            lastUsed: Date.now()
          });
        }
      }
      
      if (pool.length > 0) {
        this.pool.set(key, pool);
      }
    }
  }

  /**
   * Force cleanup of old canvases
   */
  cleanup(): void {
    const now = Date.now();
    
    for (const [key, pool] of this.pool.entries()) {
      const activeCanvases = pool.filter(canvas => {
        const isOld = (now - canvas.lastUsed) > this.maxAge;
        const shouldKeep = canvas.inUse || !isOld;
        
        if (!shouldKeep) {
          // Clean up canvas resources
          canvas.context.clearRect(0, 0, canvas.canvas.width, canvas.canvas.height);
        }
        
        return shouldKeep;
      });
      
      if (activeCanvases.length === 0) {
        this.pool.delete(key);
      } else {
        this.pool.set(key, activeCanvases);
      }
    }
  }

  /**
   * Clear all canvases and reset pool
   */
  clear(): void {
    for (const pool of this.pool.values()) {
      for (const canvas of pool) {
        canvas.context.clearRect(0, 0, canvas.canvas.width, canvas.canvas.height);
      }
    }
    
    this.pool.clear();
    this.inUseCanvases.clear();
  }

  /**
   * Dispose of all resources
   */
  dispose(): void {
    if (this.cleanupInterval !== null) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
    
    this.clear();
  }

  private createCanvas(width: number, height: number): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    
    // Optimize canvas for performance
    canvas.style.imageRendering = 'pixelated';
    
    return canvas;
  }

  private getPoolKey(
    width: number, 
    height: number, 
    options?: CanvasRenderingContext2DSettings
  ): string {
    const optionsKey = options ? JSON.stringify(options) : '';
    return `${width}x${height}${optionsKey}`;
  }

  private startCleanupTimer(): void {
    // Run cleanup every 5 minutes
    this.cleanupInterval = window.setInterval(() => {
      this.cleanup();
    }, 300000);
  }
}