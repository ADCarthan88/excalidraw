/**
 * Comprehensive Test Suite for Advanced Canvas Performance Optimization System
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ViewportCuller } from '../ViewportCuller';
import { LevelOfDetailManager, LODLevel } from '../LevelOfDetailManager';
import { CanvasPool } from '../CanvasPool';
import { PerformanceMonitor } from '../PerformanceMonitor';
import { AdvancedPerformanceRenderer } from '../OptimizedRenderer';
import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

// Mock canvas and context
const mockCanvas = {
  width: 800,
  height: 600,
  getContext: vi.fn().mockReturnValue({
    clearRect: vi.fn(),
    strokeRect: vi.fn(),
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    ellipse: vi.fn(),
    resetTransform: vi.fn(),
    save: vi.fn(),
    restore: vi.fn()
  })
} as unknown as HTMLCanvasElement;

const mockContext = mockCanvas.getContext('2d') as CanvasRenderingContext2D;

// Mock elements
const createMockElement = (id: string, x: number, y: number, width: number, height: number): NonDeletedExcalidrawElement => ({
  id,
  type: 'rectangle',
  x,
  y,
  width,
  height,
  angle: 0,
  strokeColor: '#000000',
  backgroundColor: 'transparent',
  fillStyle: 'solid',
  strokeWidth: 1,
  strokeStyle: 'solid',
  roughness: 1,
  opacity: 100,
  groupIds: [],
  frameId: null,
  index: 'a0' as const,
  roundness: null,
  seed: 1,
  versionNonce: 1,
  isDeleted: false,
  boundElements: null,
  updated: 1,
  link: null,
  locked: false
});

describe('ViewportCuller', () => {
  let culler: ViewportCuller;

  beforeEach(() => {
    culler = new ViewportCuller();
  });

  afterEach(() => {
    culler.dispose();
  });

  it('should calculate viewport bounds correctly', () => {
    const bounds = culler.calculateViewportBounds(
      mockCanvas,
      { value: 1 },
      0,
      0,
      50
    );

    expect(bounds.left).toBe(-50);
    expect(bounds.top).toBe(-50);
    expect(bounds.right).toBe(850);
    expect(bounds.bottom).toBe(650);
  });

  it('should cull elements outside viewport', () => {
    const elements = [
      createMockElement('1', 0, 0, 100, 100),     // Visible
      createMockElement('2', 1000, 1000, 100, 100), // Outside viewport
      createMockElement('3', 200, 200, 100, 100)    // Visible
    ];

    const bounds = culler.calculateViewportBounds(mockCanvas, { value: 1 }, 0, 0);
    const result = culler.cullElements(elements, bounds);

    expect(result.visibleElements).toHaveLength(2);
    expect(result.culledCount).toBe(1);
    expect(result.totalElements).toBe(3);
  });

  it('should use caching for performance', () => {
    const elements = [createMockElement('1', 0, 0, 100, 100)];
    const bounds = culler.calculateViewportBounds(mockCanvas, { value: 1 }, 0, 0);

    // First call
    const result1 = culler.cullElements(elements, bounds);
    
    // Second call should be faster due to caching
    const result2 = culler.cullElements(elements, bounds);

    expect(result1.visibleElements).toHaveLength(1);
    expect(result2.visibleElements).toHaveLength(1);
    expect(culler.getStatistics().cacheSize).toBeGreaterThan(0);
  });
});

describe('LevelOfDetailManager', () => {
  let lodManager: LevelOfDetailManager;

  beforeEach(() => {
    lodManager = new LevelOfDetailManager();
  });

  it('should calculate LOD based on zoom level', () => {
    // Very close zoom should give ultra high detail
    const ultraHighLOD = lodManager.calculateLOD(3.0, 16, 100);
    expect(ultraHighLOD).toBe(LODLevel.ULTRA_HIGH);

    // Far zoom should give lower detail
    const lowLOD = lodManager.calculateLOD(0.1, 16, 100);
    expect(lowLOD).toBe(LODLevel.MINIMAL);
  });

  it('should adjust LOD based on performance', () => {
    // Poor performance should reduce LOD
    const poorPerformanceLOD = lodManager.calculateLOD(1.0, 50, 1000); // 50ms frame time
    expect(poorPerformanceLOD).toBeGreaterThan(LODLevel.HIGH);

    // Good performance should allow higher LOD
    const goodPerformanceLOD = lodManager.calculateLOD(1.0, 10, 100); // 10ms frame time
    expect(goodPerformanceLOD).toBeLessThanOrEqual(LODLevel.HIGH);
  });

  it('should provide appropriate LOD configurations', () => {
    const ultraHighConfig = lodManager.getLODConfig(LODLevel.ULTRA_HIGH);
    expect(ultraHighConfig.simplificationFactor).toBe(1.0);
    expect(ultraHighConfig.skipComplexElements).toBe(false);

    const minimalConfig = lodManager.getLODConfig(LODLevel.MINIMAL);
    expect(minimalConfig.simplificationFactor).toBe(0.3);
    expect(minimalConfig.skipComplexElements).toBe(true);
  });

  it('should track frame time history', () => {
    lodManager.updateFrameTime(16);
    lodManager.updateFrameTime(20);
    lodManager.updateFrameTime(14);

    const averageFrameTime = lodManager.getAverageFrameTime();
    expect(averageFrameTime).toBeCloseTo(16.67, 1);
  });
});

describe('CanvasPool', () => {
  let canvasPool: CanvasPool;

  beforeEach(() => {
    canvasPool = new CanvasPool(5, 1000); // Small pool for testing
    // Mock document.createElement
    global.document = {
      createElement: vi.fn().mockReturnValue(mockCanvas)
    } as any;
  });

  afterEach(() => {
    canvasPool.dispose();
  });

  it('should acquire and release canvases', () => {
    const pooledCanvas1 = canvasPool.acquire(100, 100);
    expect(pooledCanvas1.inUse).toBe(true);
    expect(pooledCanvas1.canvas.width).toBe(100);

    canvasPool.release(pooledCanvas1);
    expect(pooledCanvas1.inUse).toBe(false);
  });

  it('should reuse released canvases', () => {
    const pooledCanvas1 = canvasPool.acquire(100, 100);
    canvasPool.release(pooledCanvas1);

    const pooledCanvas2 = canvasPool.acquire(100, 100);
    expect(pooledCanvas2.canvas).toBe(pooledCanvas1.canvas);
  });

  it('should warm up pool with common sizes', () => {
    canvasPool.warmUp([
      { width: 100, height: 100, count: 2 },
      { width: 200, height: 200, count: 1 }
    ]);

    const stats = canvasPool.getStatistics();
    expect(stats.totalCanvases).toBe(3);
    expect(stats.availableCount).toBe(3);
  });

  it('should cleanup old canvases', () => {
    const pooledCanvas = canvasPool.acquire(100, 100);
    canvasPool.release(pooledCanvas);

    // Mock old timestamp
    pooledCanvas.lastUsed = Date.now() - 2000;

    canvasPool.cleanup();
    const stats = canvasPool.getStatistics();
    expect(stats.totalCanvases).toBe(0);
  });
});

describe('PerformanceMonitor', () => {
  let monitor: PerformanceMonitor;

  beforeEach(() => {
    monitor = new PerformanceMonitor({
      enableMetrics: true,
      targetFPS: 60
    });
    vi.useFakeTimers();
  });

  afterEach(() => {
    monitor.stop();
    vi.useRealTimers();
  });

  it('should track frame metrics', () => {
    monitor.beginFrame();
    vi.advanceTimersByTime(16); // Simulate 16ms frame
    monitor.endFrame();

    const metrics = monitor.getCurrentMetrics();
    expect(metrics).toBeTruthy();
    expect(metrics!.renderTime).toBeCloseTo(16, 1);
  });

  it('should calculate average metrics', () => {
    // Record several frames
    for (let i = 0; i < 5; i++) {
      monitor.beginFrame();
      vi.advanceTimersByTime(20);
      monitor.recordElementsRendered(100);
      monitor.endFrame();
    }

    const averages = monitor.getAverageMetrics(1000);
    expect(averages.renderTime).toBeCloseTo(20, 1);
    expect(averages.elementsRendered).toBe(100);
  });

  it('should emit performance events', () => {
    const fpsDropListener = vi.fn();
    monitor.addEventListener('fps-drop', fpsDropListener);

    // Simulate slow frame
    monitor.beginFrame();
    vi.advanceTimersByTime(100); // 100ms = 10 FPS
    monitor.endFrame();

    expect(fpsDropListener).toHaveBeenCalled();
  });

  it('should provide performance summary', () => {
    monitor.beginFrame();
    monitor.recordElementsRendered(50);
    vi.advanceTimersByTime(16);
    monitor.endFrame();

    const summary = monitor.getSummary();
    expect(summary.current).toBeTruthy();
    expect(summary.isPerformant).toBeTruthy();
    expect(summary.config.targetFPS).toBe(60);
  });
});

describe('AdvancedPerformanceRenderer', () => {
  let renderer: AdvancedPerformanceRenderer;
  let mockAppState: any;

  beforeEach(() => {
    renderer = new AdvancedPerformanceRenderer({
      enableMetrics: true,
      enableVSync: false // Disable for testing
    });

    mockAppState = {
      zoom: { value: 1 },
      scrollX: 0,
      scrollY: 0
    };
  });

  afterEach(() => {
    renderer.dispose();
  });

  it('should render elements with optimizations', () => {
    const elements = [
      createMockElement('1', 0, 0, 100, 100),
      createMockElement('2', 200, 200, 100, 100)
    ];

    renderer.render({
      canvas: mockCanvas,
      context: mockContext,
      elements,
      appState: mockAppState,
      enableOptimizations: true
    });

    expect(mockContext.clearRect).toHaveBeenCalled();
  });

  it('should provide performance statistics', () => {
    const stats = renderer.getPerformanceStats();
    
    expect(stats.monitor).toBeDefined();
    expect(stats.culler).toBeDefined();
    expect(stats.lod).toBeDefined();
    expect(stats.canvasPool).toBeDefined();
  });

  it('should warm up systems', () => {
    renderer.warmUp({ width: 800, height: 600 });
    
    const stats = renderer.getPerformanceStats();
    expect(stats.canvasPool.totalCanvases).toBeGreaterThan(0);
  });

  it('should update configuration', () => {
    renderer.updateConfig({
      targetFPS: 30,
      enableLOD: false
    });

    const stats = renderer.getPerformanceStats();
    expect(stats.monitor.config.targetFPS).toBe(30);
  });

  it('should fallback to standard rendering on error', () => {
    // Mock an error in optimized rendering
    const originalCull = ViewportCuller.prototype.cullElements;
    ViewportCuller.prototype.cullElements = vi.fn().mockImplementation(() => {
      throw new Error('Test error');
    });

    const elements = [createMockElement('1', 0, 0, 100, 100)];

    expect(() => {
      renderer.render({
        canvas: mockCanvas,
        context: mockContext,
        elements,
        appState: mockAppState,
        enableOptimizations: true
      });
    }).not.toThrow();

    // Restore original method
    ViewportCuller.prototype.cullElements = originalCull;
  });
});

describe('Integration Tests', () => {
  it('should handle complex scenarios with many elements', () => {
    const renderer = new AdvancedPerformanceRenderer();
    
    // Create many elements spread across a large area
    const elements = [];
    for (let i = 0; i < 1000; i++) {
      elements.push(createMockElement(
        `element-${i}`,
        (i % 50) * 100,
        Math.floor(i / 50) * 100,
        80,
        80
      ));
    }

    const mockAppState = {
      zoom: { value: 0.5 }, // Zoomed out
      scrollX: 0,
      scrollY: 0
    };

    expect(() => {
      renderer.render({
        canvas: mockCanvas,
        context: mockContext,
        elements,
        appState: mockAppState,
        enableOptimizations: true
      });
    }).not.toThrow();

    const stats = renderer.getPerformanceStats();
    expect(stats.culler.cacheSize).toBeGreaterThan(0);
    
    renderer.dispose();
  });

  it('should adapt performance based on load', () => {
    const renderer = new AdvancedPerformanceRenderer({
      targetFPS: 60,
      enableMetrics: true
    });

    // Simulate heavy load
    for (let frame = 0; frame < 10; frame++) {
      renderer.render({
        canvas: mockCanvas,
        context: mockContext,
        elements: Array(100).fill(0).map((_, i) => 
          createMockElement(`e${i}`, i * 10, 0, 10, 10)
        ),
        appState: { zoom: { value: 1 }, scrollX: 0, scrollY: 0 },
        enableOptimizations: true
      });
    }

    const stats = renderer.getPerformanceStats();
    expect(stats.lod.currentLevel).toBeDefined();
    
    renderer.dispose();
  });
});