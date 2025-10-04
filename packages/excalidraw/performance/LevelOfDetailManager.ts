/**
 * Level of Detail (LOD) Manager
 * 
 * Dynamically adjusts rendering quality based on zoom level and element
 * complexity to maintain smooth performance across different scale levels.
 */

import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";
import type { LODLevel, LODConfig } from './types';

export class LevelOfDetailManager {
  private currentLOD: LODLevel = LODLevel.HIGH;
  private zoomThresholds: number[] = [0.1, 0.25, 0.5, 1, 2];
  private frameTimeHistory: number[] = [];
  private readonly MAX_FRAME_HISTORY = 60;
  private readonly TARGET_FRAME_TIME = 16.67; // 60 FPS target

  /**
   * Calculate appropriate LOD level based on zoom and performance
   */
  calculateLOD(
    zoomValue: number,
    averageFrameTime: number,
    elementCount: number
  ): LODLevel {
    // Base LOD on zoom level
    let lodByZoom = this.getLODByZoom(zoomValue);
    
    // Adjust based on performance
    const performanceAdjustment = this.getPerformanceAdjustment(
      averageFrameTime,
      elementCount
    );
    
    const adjustedLOD = Math.min(
      LODLevel.MINIMAL,
      Math.max(LODLevel.ULTRA_HIGH, lodByZoom + performanceAdjustment)
    );

    this.currentLOD = adjustedLOD as LODLevel;
    return this.currentLOD;
  }

  /**
   * Get LOD configuration for current level
   */
  getLODConfig(level?: LODLevel): LODConfig {
    const lodLevel = level ?? this.currentLOD;

    switch (lodLevel) {
      case LODLevel.ULTRA_HIGH:
        return {
          level: LODLevel.ULTRA_HIGH,
          simplificationFactor: 1.0,
          skipComplexElements: false,
          useSimplifiedShapes: false,
          maxTextLength: -1
        };

      case LODLevel.HIGH:
        return {
          level: LODLevel.HIGH,
          simplificationFactor: 0.9,
          skipComplexElements: false,
          useSimplifiedShapes: false,
          maxTextLength: 1000
        };

      case LODLevel.MEDIUM:
        return {
          level: LODLevel.MEDIUM,
          simplificationFactor: 0.7,
          skipComplexElements: false,
          useSimplifiedShapes: true,
          maxTextLength: 500
        };

      case LODLevel.LOW:
        return {
          level: LODLevel.LOW,
          simplificationFactor: 0.5,
          skipComplexElements: true,
          useSimplifiedShapes: true,
          maxTextLength: 200
        };

      case LODLevel.MINIMAL:
        return {
          level: LODLevel.MINIMAL,
          simplificationFactor: 0.3,
          skipComplexElements: true,
          useSimplifiedShapes: true,
          maxTextLength: 50
        };

      default:
        return this.getLODConfig(LODLevel.HIGH);
    }
  }

  /**
   * Apply LOD optimizations to element rendering
   */
  applyLODOptimizations(
    element: NonDeletedExcalidrawElement,
    context: CanvasRenderingContext2D,
    config: LODConfig
  ): boolean {
    // Skip complex elements at low LOD levels
    if (config.skipComplexElements && this.isComplexElement(element)) {
      this.renderSimplifiedElement(element, context, config);
      return true;
    }

    // Apply text truncation
    if (element.type === "text" && config.maxTextLength > 0) {
      return this.applyTextLOD(element, context, config);
    }

    // Apply shape simplification
    if (config.useSimplifiedShapes) {
      return this.applyShapeLOD(element, context, config);
    }

    return false; // No LOD applied, use original rendering
  }

  /**
   * Update frame time history for performance tracking
   */
  updateFrameTime(frameTime: number): void {
    this.frameTimeHistory.push(frameTime);
    if (this.frameTimeHistory.length > this.MAX_FRAME_HISTORY) {
      this.frameTimeHistory.shift();
    }
  }

  /**
   * Get average frame time
   */
  getAverageFrameTime(): number {
    if (this.frameTimeHistory.length === 0) return this.TARGET_FRAME_TIME;
    
    return this.frameTimeHistory.reduce((sum, time) => sum + time, 0) / 
           this.frameTimeHistory.length;
  }

  /**
   * Get current LOD level
   */
  getCurrentLOD(): LODLevel {
    return this.currentLOD;
  }

  /**
   * Set custom zoom thresholds
   */
  setZoomThresholds(thresholds: number[]): void {
    this.zoomThresholds = [...thresholds].sort((a, b) => a - b);
  }

  private getLODByZoom(zoomValue: number): LODLevel {
    for (let i = 0; i < this.zoomThresholds.length; i++) {
      if (zoomValue <= this.zoomThresholds[i]) {
        return i as LODLevel;
      }
    }
    return LODLevel.ULTRA_HIGH;
  }

  private getPerformanceAdjustment(frameTime: number, elementCount: number): number {
    const performanceRatio = frameTime / this.TARGET_FRAME_TIME;
    const complexityFactor = Math.log10(Math.max(1, elementCount / 100));
    
    if (performanceRatio > 2.0 || complexityFactor > 2) return 2;
    if (performanceRatio > 1.5 || complexityFactor > 1.5) return 1;
    if (performanceRatio < 0.8 && complexityFactor < 0.5) return -1;
    
    return 0;
  }

  private isComplexElement(element: NonDeletedExcalidrawElement): boolean {
    switch (element.type) {
      case "freedraw":
        return (element.points?.length ?? 0) > 50;
      case "text":
        return element.text.length > 500;
      case "image":
        return true;
      default:
        return false;
    }
  }

  private renderSimplifiedElement(
    element: NonDeletedExcalidrawElement,
    context: CanvasRenderingContext2D,
    config: LODConfig
  ): void {
    const { x, y, width, height } = element;
    
    context.save();
    context.globalAlpha = 0.5;
    context.fillStyle = element.strokeColor || "#000000";
    context.fillRect(x, y, width, height);
    context.restore();
  }

  private applyTextLOD(
    element: NonDeletedExcalidrawElement,
    context: CanvasRenderingContext2D,
    config: LODConfig
  ): boolean {
    if (element.type !== "text") return false;
    
    const truncatedText = element.text.length > config.maxTextLength
      ? element.text.substring(0, config.maxTextLength) + "..."
      : element.text;
    
    // Would need to implement text rendering with truncation
    // This is a simplified approach
    return truncatedText !== element.text;
  }

  private applyShapeLOD(
    element: NonDeletedExcalidrawElement,
    context: CanvasRenderingContext2D,
    config: LODConfig
  ): boolean {
    // Apply simplified rendering for shapes
    switch (element.type) {
      case "rectangle":
      case "ellipse":
        // Use simpler stroke/fill operations
        return this.renderSimplifiedShape(element, context, config);
      case "freedraw":
        // Reduce point density
        return this.renderSimplifiedFreehand(element, context, config);
      default:
        return false;
    }
  }

  private renderSimplifiedShape(
    element: NonDeletedExcalidrawElement,
    context: CanvasRenderingContext2D,
    config: LODConfig
  ): boolean {
    const { x, y, width, height } = element;
    
    context.save();
    context.lineWidth = Math.max(1, (element.strokeWidth || 1) * config.simplificationFactor);
    context.strokeStyle = element.strokeColor || "#000000";
    
    if (element.type === "rectangle") {
      context.strokeRect(x, y, width, height);
    } else if (element.type === "ellipse") {
      context.beginPath();
      context.ellipse(x + width/2, y + height/2, width/2, height/2, 0, 0, 2 * Math.PI);
      context.stroke();
    }
    
    context.restore();
    return true;
  }

  private renderSimplifiedFreehand(
    element: NonDeletedExcalidrawElement,
    context: CanvasRenderingContext2D,
    config: LODConfig
  ): boolean {
    if (!element.points || element.points.length < 2) return false;
    
    const skipFactor = Math.ceil(1 / config.simplificationFactor);
    const points = element.points.filter((_, index) => index % skipFactor === 0);
    
    if (points.length < 2) return false;
    
    context.save();
    context.beginPath();
    context.moveTo(points[0][0], points[0][1]);
    
    for (let i = 1; i < points.length; i++) {
      context.lineTo(points[i][0], points[i][1]);
    }
    
    context.strokeStyle = element.strokeColor || "#000000";
    context.lineWidth = element.strokeWidth || 1;
    context.stroke();
    context.restore();
    
    return true;
  }
}