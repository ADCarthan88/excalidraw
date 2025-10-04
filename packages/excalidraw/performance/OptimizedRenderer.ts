/**
 * Advanced Performance-Optimized Renderer
 * 
 * Main renderer that integrates all performance optimizations including
 * viewport culling, level-of-detail, canvas pooling, and real-time monitoring.
 */

import { renderElement } from "@excalidraw/element";
import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";
import type { StaticCanvasAppState } from "../types";

import { ViewportCuller } from './ViewportCuller';
import { LevelOfDetailManager } from './LevelOfDetailManager';
import { CanvasPool } from './CanvasPool';
import { PerformanceMonitor } from './PerformanceMonitor';
import type { PerformanceConfig } from './types';

export interface AdvancedRenderConfig {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
  elements: readonly NonDeletedExcalidrawElement[];
  appState: StaticCanvasAppState;
  enableOptimizations?: boolean;
  performanceConfig?: Partial<PerformanceConfig>;
}

export class AdvancedPerformanceRenderer {
  private viewportCuller: ViewportCuller;
  private lodManager: LevelOfDetailManager;
  private canvasPool: CanvasPool;
  private performanceMonitor: PerformanceMonitor;
  private isOptimizationsEnabled: boolean;

  constructor(config: Partial<PerformanceConfig> = {}) {
    this.viewportCuller = new ViewportCuller();
    this.lodManager = new LevelOfDetailManager();
    this.canvasPool = new CanvasPool();
    this.performanceMonitor = new PerformanceMonitor(config);
    this.isOptimizationsEnabled = config.enableMetrics !== false;

    // Set up performance monitoring
    this.performanceMonitor.addEventListener('fps-drop', (event, data) => {
      console.warn(`Performance warning: FPS dropped to ${data.current.toFixed(1)} (target: ${data.target})`);
    });

    this.performanceMonitor.addEventListener('memory-warning', (event, data) => {
      console.warn(`Memory warning: ${data.current.toFixed(1)}MB used (max: ${data.max}MB)`);
      this.canvasPool.cleanup();
    });
  }

  /**
   * Render elements with advanced performance optimizations
   */
  render(config: AdvancedRenderConfig): void {
    const { canvas, context, elements, appState } = config;
    
    if (!this.isOptimizationsEnabled) {
      // Fallback to standard rendering
      this.renderStandard(config);
      return;
    }

    this.performanceMonitor.beginFrame();

    try {
      // Step 1: Viewport Culling
      const viewportBounds = this.viewportCuller.calculateViewportBounds(
        canvas,
        appState.zoom,
        appState.scrollX,
        appState.scrollY
      );

      const cullingResult = this.viewportCuller.cullElements(elements, viewportBounds);
      this.performanceMonitor.recordCulling(cullingResult.cullingTime, cullingResult.culledCount);

      // Step 2: Level of Detail Calculation
      const averageFrameTime = this.lodManager.getAverageFrameTime();
      const lodLevel = this.lodManager.calculateLOD(
        appState.zoom.value,
        averageFrameTime,
        cullingResult.visibleElements.length
      );
      const lodConfig = this.lodManager.getLODConfig(lodLevel);

      // Step 3: Batch and Render Visible Elements
      const batchStartTime = performance.now();
      
      // Clear canvas
      context.clearRect(0, 0, canvas.width, canvas.height);
      
      // Render elements with optimizations
      for (const element of cullingResult.visibleElements) {
        this.renderElementOptimized(element, context, lodConfig, appState);
      }

      const batchingTime = performance.now() - batchStartTime;
      this.performanceMonitor.recordBatching(batchingTime);
      this.performanceMonitor.recordElementsRendered(cullingResult.visibleElements.length);

      // Update LOD frame time
      this.lodManager.updateFrameTime(performance.now() - this.performanceMonitor['frameStartTime']);

    } catch (error) {
      console.error('Error in optimized rendering:', error);
      // Fallback to standard rendering
      this.renderStandard(config);
    } finally {
      this.performanceMonitor.endFrame();
    }
  }

  /**
   * Start performance monitoring
   */
  startMonitoring(): void {
    this.performanceMonitor.start();
  }

  /**
   * Stop performance monitoring
   */
  stopMonitoring(): void {
    this.performanceMonitor.stop();
  }

  /**
   * Get performance statistics
   */
  getPerformanceStats() {
    return {
      monitor: this.performanceMonitor.getSummary(),
      culler: this.viewportCuller.getStatistics(),
      lod: {
        currentLevel: this.lodManager.getCurrentLOD(),
        averageFrameTime: this.lodManager.getAverageFrameTime()
      },
      canvasPool: this.canvasPool.getStatistics()
    };
  }

  /**
   * Update performance configuration
   */
  updateConfig(config: Partial<PerformanceConfig>): void {
    this.performanceMonitor.updateConfig(config);
    
    if (config.lodZoomThresholds) {
      this.lodManager.setZoomThresholds(config.lodZoomThresholds);
    }
  }

  /**
   * Warm up systems for better initial performance
   */
  warmUp(canvasSize: { width: number; height: number }): void {
    // Warm up canvas pool with common sizes
    this.canvasPool.warmUp([
      { width: canvasSize.width, height: canvasSize.height, count: 2 },
      { width: 512, height: 512, count: 3 },
      { width: 256, height: 256, count: 5 }
    ]);
  }

  /**
   * Dispose of all resources
   */
  dispose(): void {
    this.performanceMonitor.stop();
    this.viewportCuller.dispose();
    this.canvasPool.dispose();
  }

  private renderElementOptimized(
    element: NonDeletedExcalidrawElement,
    context: CanvasRenderingContext2D,
    lodConfig: any,
    appState: StaticCanvasAppState
  ): void {
    // Apply LOD optimizations
    const lodApplied = this.lodManager.applyLODOptimizations(element, context, lodConfig);
    
    if (!lodApplied) {
      // Use standard element rendering
      renderElement(element, context, appState, {});
    }
  }

  private renderStandard(config: AdvancedRenderConfig): void {
    const { context, elements, appState, canvas } = config;
    
    context.clearRect(0, 0, canvas.width, canvas.height);
    
    for (const element of elements) {
      renderElement(element, context, appState, {});
    }
  }
}

/**
 * Factory function to create an optimized renderer
 */
export function createPerformanceOptimizedRenderer(
  config: Partial<PerformanceConfig> = {}
): AdvancedPerformanceRenderer {
  return new AdvancedPerformanceRenderer(config);
}

/**
 * Utility function to render with automatic optimizations
 */
export function renderWithOptimizations(config: AdvancedRenderConfig): void {
  const renderer = createPerformanceOptimizedRenderer(config.performanceConfig);
  
  try {
    renderer.render(config);
  } finally {
    renderer.dispose();
  }
}