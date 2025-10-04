/**
 * Performance Monitor
 * 
 * Real-time performance monitoring system that tracks frame rates,
 * render times, memory usage, and other performance metrics.
 */

import type { 
  PerformanceMetrics, 
  PerformanceConfig, 
  PerformanceEvent, 
  PerformanceEventListener 
} from './types';

export class PerformanceMonitor {
  private metrics: PerformanceMetrics[] = [];
  private currentFrame: Partial<PerformanceMetrics> = {};
  private listeners = new Map<PerformanceEvent, Set<PerformanceEventListener>>();
  private config: PerformanceConfig;
  private lastFrameTime = 0;
  private frameStartTime = 0;
  private isMonitoring = false;
  private animationFrameId: number | null = null;
  
  // Moving averages for smoothing
  private frameTimeHistory: number[] = [];
  private readonly HISTORY_SIZE = 60; // 1 second at 60fps

  constructor(config: Partial<PerformanceConfig> = {}) {
    this.config = {
      enableVSync: true,
      targetFPS: 60,
      maxMemoryMB: 512,
      enableMetrics: true,
      cullOutsideViewport: true,
      enableLOD: true,
      enableBatching: true,
      enableCaching: true,
      cacheMaxSize: 100,
      lodZoomThresholds: [0.1, 0.25, 0.5, 1, 2],
      ...config
    };
  }

  /**
   * Start performance monitoring
   */
  start(): void {
    if (this.isMonitoring) return;
    
    this.isMonitoring = true;
    this.lastFrameTime = performance.now();
    this.scheduleNextFrame();
  }

  /**
   * Stop performance monitoring
   */
  stop(): void {
    this.isMonitoring = false;
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  /**
   * Begin frame measurement
   */
  beginFrame(): void {
    if (!this.config.enableMetrics) return;
    
    this.frameStartTime = performance.now();
    this.currentFrame = {
      timestamp: this.frameStartTime,
      elementsRendered: 0,
      elementsCulled: 0
    };
    
    this.emit('frame-start', { timestamp: this.frameStartTime });
  }

  /**
   * End frame measurement
   */
  endFrame(): void {
    if (!this.config.enableMetrics) return;
    
    const frameEndTime = performance.now();
    const renderTime = frameEndTime - this.frameStartTime;
    const frameRate = this.calculateFrameRate(frameEndTime);
    
    // Update frame time history
    this.frameTimeHistory.push(renderTime);
    if (this.frameTimeHistory.length > this.HISTORY_SIZE) {
      this.frameTimeHistory.shift();
    }

    const metrics: PerformanceMetrics = {
      frameRate,
      renderTime,
      cullingTime: this.currentFrame.cullingTime || 0,
      batchingTime: this.currentFrame.batchingTime || 0,
      cacheHitRate: this.currentFrame.cacheHitRate || 0,
      memoryUsage: this.estimateMemoryUsage(),
      elementsRendered: this.currentFrame.elementsRendered || 0,
      elementsCulled: this.currentFrame.elementsCulled || 0,
      timestamp: frameEndTime
    };

    this.addMetrics(metrics);
    this.checkPerformanceThresholds(metrics);
    this.emit('frame-end', metrics);
    
    this.lastFrameTime = frameEndTime;
  }

  /**
   * Record culling performance
   */
  recordCulling(cullingTime: number, elementsCulled: number): void {
    this.currentFrame.cullingTime = cullingTime;
    this.currentFrame.elementsCulled = elementsCulled;
    this.emit('culling-complete', { cullingTime, elementsCulled });
  }

  /**
   * Record batching performance
   */
  recordBatching(batchingTime: number): void {
    this.currentFrame.batchingTime = batchingTime;
    this.emit('batch-complete', { batchingTime });
  }

  /**
   * Record cache hit/miss
   */
  recordCacheHit(isHit: boolean): void {
    this.emit(isHit ? 'cache-hit' : 'cache-miss', { isHit });
  }

  /**
   * Record elements rendered
   */
  recordElementsRendered(count: number): void {
    this.currentFrame.elementsRendered = count;
  }

  /**
   * Get current performance metrics
   */
  getCurrentMetrics(): PerformanceMetrics | null {
    return this.metrics.length > 0 ? this.metrics[this.metrics.length - 1] : null;
  }

  /**
   * Get average metrics over specified time period
   */
  getAverageMetrics(timeWindowMs: number = 1000): Partial<PerformanceMetrics> {
    const now = performance.now();
    const recentMetrics = this.metrics.filter(m => now - m.timestamp <= timeWindowMs);
    
    if (recentMetrics.length === 0) return {};

    const avg = recentMetrics.reduce(
      (acc, metrics) => ({
        frameRate: acc.frameRate + metrics.frameRate,
        renderTime: acc.renderTime + metrics.renderTime,
        cullingTime: acc.cullingTime + metrics.cullingTime,
        batchingTime: acc.batchingTime + metrics.batchingTime,
        cacheHitRate: acc.cacheHitRate + metrics.cacheHitRate,
        memoryUsage: acc.memoryUsage + metrics.memoryUsage,
        elementsRendered: acc.elementsRendered + metrics.elementsRendered,
        elementsCulled: acc.elementsCulled + metrics.elementsCulled
      }),
      {
        frameRate: 0, renderTime: 0, cullingTime: 0, batchingTime: 0,
        cacheHitRate: 0, memoryUsage: 0, elementsRendered: 0, elementsCulled: 0
      }
    );

    const count = recentMetrics.length;
    return {
      frameRate: avg.frameRate / count,
      renderTime: avg.renderTime / count,
      cullingTime: avg.cullingTime / count,
      batchingTime: avg.batchingTime / count,
      cacheHitRate: avg.cacheHitRate / count,
      memoryUsage: avg.memoryUsage / count,
      elementsRendered: avg.elementsRendered / count,
      elementsCulled: avg.elementsCulled / count
    };
  }

  /**
   * Add event listener
   */
  addEventListener(event: PerformanceEvent, listener: PerformanceEventListener): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(listener);
  }

  /**
   * Remove event listener
   */
  removeEventListener(event: PerformanceEvent, listener: PerformanceEventListener): void {
    const eventListeners = this.listeners.get(event);
    if (eventListeners) {
      eventListeners.delete(listener);
    }
  }

  /**
   * Get performance summary
   */
  getSummary() {
    const recent = this.getAverageMetrics(5000); // Last 5 seconds
    const current = this.getCurrentMetrics();
    
    return {
      current,
      averages: recent,
      isPerformant: (recent.frameRate || 0) >= this.config.targetFPS * 0.9,
      memoryWarning: (recent.memoryUsage || 0) > this.config.maxMemoryMB * 0.8,
      config: this.config
    };
  }

  /**
   * Update configuration
   */
  updateConfig(newConfig: Partial<PerformanceConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  /**
   * Clear metrics history
   */
  clearHistory(): void {
    this.metrics = [];
    this.frameTimeHistory = [];
  }

  private calculateFrameRate(currentTime: number): number {
    const deltaTime = currentTime - this.lastFrameTime;
    return deltaTime > 0 ? 1000 / deltaTime : 0;
  }

  private estimateMemoryUsage(): number {
    // Rough estimation based on various factors
    // In a real implementation, this would use performance.measureUserAgentSpecificMemory()
    // or other memory monitoring APIs
    const metricsMemory = this.metrics.length * 0.001; // KB
    return metricsMemory;
  }

  private addMetrics(metrics: PerformanceMetrics): void {
    this.metrics.push(metrics);
    
    // Keep only recent metrics to prevent memory leaks
    const maxAge = 30000; // 30 seconds
    const cutoff = metrics.timestamp - maxAge;
    this.metrics = this.metrics.filter(m => m.timestamp > cutoff);
  }

  private checkPerformanceThresholds(metrics: PerformanceMetrics): void {
    // Check for performance issues
    if (metrics.frameRate < this.config.targetFPS * 0.8) {
      this.emit('fps-drop', { 
        current: metrics.frameRate, 
        target: this.config.targetFPS 
      });
    }

    if (metrics.memoryUsage > this.config.maxMemoryMB * 0.9) {
      this.emit('memory-warning', { 
        current: metrics.memoryUsage, 
        max: this.config.maxMemoryMB 
      });
    }
  }

  private emit(event: PerformanceEvent, data: any): void {
    const eventListeners = this.listeners.get(event);
    if (eventListeners) {
      for (const listener of eventListeners) {
        try {
          listener(event, data);
        } catch (error) {
          console.error(`Error in performance event listener for ${event}:`, error);
        }
      }
    }
  }

  private scheduleNextFrame(): void {
    if (!this.isMonitoring) return;
    
    this.animationFrameId = requestAnimationFrame(() => {
      this.scheduleNextFrame();
    });
  }
}