/**
 * Viewport Culling System
 * 
 * Implements intelligent viewport culling to skip rendering elements
 * that are outside the visible canvas area, significantly improving
 * performance for large diagrams.
 */

import { getElementAbsoluteCoords } from "@excalidraw/element";
import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";
import type { ViewportBounds, CullingResult } from './types';

export class ViewportCuller {
  private lastBounds: ViewportBounds | null = null;
  private cullingCache = new Map<string, boolean>();
  private framesSinceUpdate = 0;
  private readonly CACHE_INVALIDATION_FRAMES = 10;

  /**
   * Calculate viewport bounds from canvas and zoom
   */
  calculateViewportBounds(
    canvas: HTMLCanvasElement,
    zoom: { value: number },
    scrollX: number,
    scrollY: number,
    padding: number = 100
  ): ViewportBounds {
    const canvasWidth = canvas.width / window.devicePixelRatio;
    const canvasHeight = canvas.height / window.devicePixelRatio;
    
    const left = (-scrollX - padding) / zoom.value;
    const top = (-scrollY - padding) / zoom.value;
    const right = (canvasWidth - scrollX + padding) / zoom.value;
    const bottom = (canvasHeight - scrollY + padding) / zoom.value;

    return {
      left,
      top,
      right,
      bottom,
      width: right - left,
      height: bottom - top
    };
  }

  /**
   * Perform viewport culling on elements
   */
  cullElements(
    elements: readonly NonDeletedExcalidrawElement[],
    viewportBounds: ViewportBounds,
    forceUpdate: boolean = false
  ): CullingResult {
    const startTime = performance.now();
    
    // Check if we need to invalidate cache
    const boundsChanged = this.hasBoundsChanged(viewportBounds);
    if (boundsChanged || forceUpdate || this.framesSinceUpdate > this.CACHE_INVALIDATION_FRAMES) {
      this.cullingCache.clear();
      this.lastBounds = viewportBounds;
      this.framesSinceUpdate = 0;
    } else {
      this.framesSinceUpdate++;
    }

    const visibleElements: NonDeletedExcalidrawElement[] = [];
    let culledCount = 0;

    for (const element of elements) {
      const cacheKey = `${element.id}-${element.version}`;
      
      let isVisible: boolean;
      if (this.cullingCache.has(cacheKey)) {
        isVisible = this.cullingCache.get(cacheKey)!;
      } else {
        isVisible = this.isElementVisible(element, viewportBounds);
        this.cullingCache.set(cacheKey, isVisible);
      }

      if (isVisible) {
        visibleElements.push(element);
      } else {
        culledCount++;
      }
    }

    const cullingTime = performance.now() - startTime;

    return {
      visibleElements,
      culledCount,
      totalElements: elements.length,
      cullingTime
    };
  }

  /**
   * Check if element is visible within viewport bounds
   */
  private isElementVisible(
    element: NonDeletedExcalidrawElement,
    bounds: ViewportBounds
  ): boolean {
    const [x1, y1, x2, y2] = getElementAbsoluteCoords(element, true);

    // Use AABB (Axis-Aligned Bounding Box) intersection test
    return !(
      x2 < bounds.left ||
      x1 > bounds.right ||
      y2 < bounds.top ||
      y1 > bounds.bottom
    );
  }

  /**
   * Check if viewport bounds have changed significantly
   */
  private hasBoundsChanged(newBounds: ViewportBounds): boolean {
    if (!this.lastBounds) return true;

    const threshold = 10; // pixels
    return (
      Math.abs(this.lastBounds.left - newBounds.left) > threshold ||
      Math.abs(this.lastBounds.top - newBounds.top) > threshold ||
      Math.abs(this.lastBounds.width - newBounds.width) > threshold ||
      Math.abs(this.lastBounds.height - newBounds.height) > threshold
    );
  }

  /**
   * Get culling statistics
   */
  getStatistics() {
    return {
      cacheSize: this.cullingCache.size,
      framesSinceUpdate: this.framesSinceUpdate,
      lastBounds: this.lastBounds
    };
  }

  /**
   * Clear culling cache
   */
  clearCache(): void {
    this.cullingCache.clear();
  }

  /**
   * Dispose of resources
   */
  dispose(): void {
    this.cullingCache.clear();
    this.lastBounds = null;
  }
}