/**
 * Advanced Canvas Performance Optimization System
 * 
 * This module provides comprehensive performance optimizations for Excalidraw's
 * canvas rendering, including viewport culling, level-of-detail rendering,
 * canvas pooling, and real-time performance monitoring.
 * 
 * Features:
 * - Intelligent viewport culling to skip off-screen elements
 * - Dynamic level-of-detail based on zoom level and element complexity
 * - Canvas context pooling for reduced allocation overhead
 * - Real-time performance metrics and bottleneck detection
 * - Smart batching of similar rendering operations
 * - Memory-efficient caching with automatic cleanup
 * 
 * @author ADCarthan88
 * @version 1.0.0
 */

export { ViewportCuller } from './ViewportCuller';
export { LevelOfDetailManager } from './LevelOfDetailManager';
export { CanvasPool } from './CanvasPool';
export { PerformanceMonitor } from './PerformanceMonitor';
export { RenderBatcher } from './RenderBatcher';
export { CacheManager } from './CacheManager';

export type {
  ViewportBounds,
  CullingResult,
  LODLevel,
  PerformanceMetrics,
  RenderBatch,
  CacheEntry,
  PerformanceConfig
} from './types';

export { createPerformanceOptimizedRenderer } from './OptimizedRenderer';