/**
 * TypeScript definitions for Advanced Canvas Performance Optimization System
 */

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";
import type { Zoom } from "../types";

/**
 * Viewport bounds for culling calculations
 */
export interface ViewportBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

/**
 * Result of viewport culling operation
 */
export interface CullingResult {
  visibleElements: NonDeletedExcalidrawElement[];
  culledCount: number;
  totalElements: number;
  cullingTime: number;
}

/**
 * Level of detail for rendering optimization
 */
export enum LODLevel {
  ULTRA_HIGH = 0,  // Full detail, close zoom
  HIGH = 1,        // High detail, normal zoom
  MEDIUM = 2,      // Medium detail, far zoom
  LOW = 3,         // Low detail, very far zoom
  MINIMAL = 4      // Minimal detail, ultra far zoom
}

/**
 * Level of detail configuration
 */
export interface LODConfig {
  level: LODLevel;
  simplificationFactor: number;
  skipComplexElements: boolean;
  useSimplifiedShapes: boolean;
  maxTextLength: number;
}

/**
 * Performance metrics tracked by the system
 */
export interface PerformanceMetrics {
  frameRate: number;
  renderTime: number;
  cullingTime: number;
  batchingTime: number;
  cacheHitRate: number;
  memoryUsage: number;
  elementsRendered: number;
  elementsCulled: number;
  timestamp: number;
}

/**
 * Configuration for performance monitoring
 */
export interface PerformanceConfig {
  enableVSync: boolean;
  targetFPS: number;
  maxMemoryMB: number;
  enableMetrics: boolean;
  cullOutsideViewport: boolean;
  enableLOD: boolean;
  enableBatching: boolean;
  enableCaching: boolean;
  cacheMaxSize: number;
  lodZoomThresholds: number[];
}

/**
 * Render batch for grouping similar operations
 */
export interface RenderBatch {
  type: 'stroke' | 'fill' | 'text' | 'image';
  elements: NonDeletedExcalidrawElement[];
  context: CanvasRenderingContext2D;
  priority: number;
}

/**
 * Cache entry for rendered elements
 */
export interface CacheEntry {
  key: string;
  canvas: HTMLCanvasElement;
  lastUsed: number;
  hitCount: number;
  memorySize: number;
}

/**
 * Canvas pool entry
 */
export interface PooledCanvas {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
  inUse: boolean;
  created: number;
  lastUsed: number;
}

/**
 * Performance event types
 */
export type PerformanceEvent = 
  | 'frame-start'
  | 'frame-end'
  | 'culling-complete'
  | 'batch-complete'
  | 'cache-hit'
  | 'cache-miss'
  | 'memory-warning'
  | 'fps-drop';

/**
 * Performance event listener
 */
export type PerformanceEventListener = (
  event: PerformanceEvent,
  data: any
) => void;