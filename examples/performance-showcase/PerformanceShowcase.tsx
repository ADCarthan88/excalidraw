/**
 * Advanced Performance Analytics Showcase
 * 
 * A comprehensive example demonstrating the Advanced Canvas Performance
 * Optimization System in action with real-time metrics and interactive controls.
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { createPerformanceOptimizedRenderer } from '../performance/OptimizedRenderer';
import { PerformanceMonitor } from '../performance/PerformanceMonitor';
import type { PerformanceMetrics, PerformanceConfig } from '../performance/types';
import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";

interface PerformanceShowcaseProps {
  elements: readonly NonDeletedExcalidrawElement[];
  appState: any;
}

export const PerformanceShowcase: React.FC<PerformanceShowcaseProps> = ({
  elements,
  appState
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<ReturnType<typeof createPerformanceOptimizedRenderer>>();
  const [metrics, setMetrics] = useState<PerformanceMetrics | null>(null);
  const [config, setConfig] = useState<Partial<PerformanceConfig>>({
    targetFPS: 60,
    enableVSync: true,
    cullOutsideViewport: true,
    enableLOD: true,
    enableBatching: true,
    enableCaching: true,
    enableMetrics: true,
    maxMemoryMB: 512,
    cacheMaxSize: 100,
    lodZoomThresholds: [0.1, 0.25, 0.5, 1.0, 2.0]
  });
  const [isMonitoring, setIsMonitoring] = useState(false);
  const [performanceHistory, setPerformanceHistory] = useState<PerformanceMetrics[]>([]);

  // Initialize renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const renderer = createPerformanceOptimizedRenderer(config);
    rendererRef.current = renderer;

    // Warm up the renderer
    renderer.warmUp({ width: canvas.width, height: canvas.height });

    // Set up performance monitoring
    const monitor = renderer.getPerformanceMonitor();
    
    const updateMetrics = () => {
      const currentMetrics = monitor.getCurrentMetrics();
      if (currentMetrics) {
        setMetrics(currentMetrics);
        setPerformanceHistory(prev => {
          const newHistory = [...prev, currentMetrics];
          // Keep only last 100 entries for the chart
          return newHistory.slice(-100);
        });
      }
    };

    // Performance event listeners
    monitor.addEventListener('frame-end', updateMetrics);
    monitor.addEventListener('fps-drop', (event, data) => {
      console.warn(`🚨 FPS Drop: ${data.current.toFixed(1)} FPS (target: ${data.target})`);
    });
    monitor.addEventListener('memory-warning', (event, data) => {
      console.warn(`🚨 Memory Warning: ${data.current.toFixed(1)}MB used`);
    });

    return () => {
      renderer.dispose();
    };
  }, [config]);

  // Render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const renderer = rendererRef.current;
    if (!canvas || !renderer) return;

    const context = canvas.getContext('2d');
    if (!context) return;

    let animationId: number;

    const renderFrame = () => {
      renderer.render({
        canvas,
        context,
        elements,
        appState,
        enableOptimizations: true,
        performanceConfig: config
      });

      if (isMonitoring) {
        animationId = requestAnimationFrame(renderFrame);
      }
    };

    if (isMonitoring) {
      renderer.startMonitoring();
      renderFrame();
    } else {
      renderer.stopMonitoring();
    }

    return () => {
      if (animationId) {
        cancelAnimationFrame(animationId);
      }
    };
  }, [elements, appState, isMonitoring, config]);

  // Configuration handlers
  const handleConfigChange = useCallback((key: keyof PerformanceConfig, value: any) => {
    setConfig(prev => ({
      ...prev,
      [key]: value
    }));
  }, []);

  const toggleMonitoring = useCallback(() => {
    setIsMonitoring(prev => !prev);
  }, []);

  const clearHistory = useCallback(() => {
    setPerformanceHistory([]);
  }, []);

  // Get performance statistics
  const stats = rendererRef.current?.getPerformanceStats();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
      {/* Canvas */}
      <canvas
        ref={canvasRef}
        width={1200}
        height={800}
        style={{ border: '1px solid #ccc', flex: 1 }}
      />

      {/* Control Panel */}
      <div style={{ 
        padding: '20px', 
        backgroundColor: '#f5f5f5', 
        borderTop: '1px solid #ccc',
        display: 'flex',
        gap: '20px'
      }}>
        {/* Performance Controls */}
        <div>
          <h3>Performance Controls</h3>
          <button onClick={toggleMonitoring}>
            {isMonitoring ? '⏹️ Stop Monitoring' : '▶️ Start Monitoring'}
          </button>
          <button onClick={clearHistory} style={{ marginLeft: '10px' }}>
            🗑️ Clear History
          </button>
          
          <div style={{ marginTop: '10px' }}>
            <label>
              Target FPS:
              <input
                type="number"
                value={config.targetFPS}
                onChange={(e) => handleConfigChange('targetFPS', parseInt(e.target.value))}
                min="15"
                max="120"
                style={{ marginLeft: '5px', width: '60px' }}
              />
            </label>
          </div>

          <div>
            <label>
              Max Memory (MB):
              <input
                type="number"
                value={config.maxMemoryMB}
                onChange={(e) => handleConfigChange('maxMemoryMB', parseInt(e.target.value))}
                min="128"
                max="2048"
                step="128"
                style={{ marginLeft: '5px', width: '80px' }}
              />
            </label>
          </div>
        </div>

        {/* Feature Toggles */}
        <div>
          <h3>Optimization Features</h3>
          {[
            { key: 'cullOutsideViewport', label: 'Viewport Culling' },
            { key: 'enableLOD', label: 'Level of Detail' },
            { key: 'enableBatching', label: 'Smart Batching' },
            { key: 'enableCaching', label: 'Canvas Pooling' },
            { key: 'enableVSync', label: 'VSync' },
            { key: 'enableMetrics', label: 'Metrics Tracking' }
          ].map(({ key, label }) => (
            <div key={key}>
              <label>
                <input
                  type="checkbox"
                  checked={config[key as keyof PerformanceConfig] as boolean}
                  onChange={(e) => handleConfigChange(key as keyof PerformanceConfig, e.target.checked)}
                />
                {label}
              </label>
            </div>
          ))}
        </div>

        {/* Real-time Metrics */}
        <div>
          <h3>Real-time Metrics</h3>
          {metrics ? (
            <div style={{ fontFamily: 'monospace', fontSize: '12px' }}>
              <div>🎯 FPS: <strong>{metrics.frameRate.toFixed(1)}</strong></div>
              <div>⏱️ Render Time: <strong>{metrics.renderTime.toFixed(2)}ms</strong></div>
              <div>🔍 Culling Time: <strong>{metrics.cullingTime.toFixed(2)}ms</strong></div>
              <div>📦 Batching Time: <strong>{metrics.batchingTime.toFixed(2)}ms</strong></div>
              <div>💾 Cache Hit Rate: <strong>{(metrics.cacheHitRate * 100).toFixed(1)}%</strong></div>
              <div>🧠 Memory Usage: <strong>{metrics.memoryUsage.toFixed(1)}MB</strong></div>
              <div>✅ Elements Rendered: <strong>{metrics.elementsRendered}</strong></div>
              <div>❌ Elements Culled: <strong>{metrics.elementsCulled}</strong></div>
            </div>
          ) : (
            <div>No metrics available</div>
          )}
        </div>

        {/* System Statistics */}
        <div>
          <h3>System Statistics</h3>
          {stats ? (
            <div style={{ fontFamily: 'monospace', fontSize: '12px' }}>
              <div><strong>Culler:</strong></div>
              <div>Cache Size: {stats.culler.cacheSize}</div>
              <div>Frames Since Update: {stats.culler.framesSinceUpdate}</div>
              
              <div style={{ marginTop: '10px' }}><strong>LOD:</strong></div>
              <div>Current Level: {stats.lod.currentLevel}</div>
              <div>Avg Frame Time: {stats.lod.averageFrameTime.toFixed(2)}ms</div>
              
              <div style={{ marginTop: '10px' }}><strong>Canvas Pool:</strong></div>
              <div>Total Canvases: {stats.canvasPool.totalCanvases}</div>
              <div>In Use: {stats.canvasPool.inUseCount}</div>
              <div>Available: {stats.canvasPool.availableCount}</div>
              <div>Memory Est: {(stats.canvasPool.memoryEstimate / (1024 * 1024)).toFixed(1)}MB</div>
            </div>
          ) : (
            <div>No statistics available</div>
          )}
        </div>

        {/* Performance Chart */}
        <div>
          <h3>Performance Chart</h3>
          <div style={{ 
            width: '300px', 
            height: '150px', 
            border: '1px solid #ccc',
            backgroundColor: 'white',
            position: 'relative',
            overflow: 'hidden'
          }}>
            <PerformanceChart history={performanceHistory} targetFPS={config.targetFPS || 60} />
          </div>
        </div>
      </div>
    </div>
  );
};

// Simple performance chart component
const PerformanceChart: React.FC<{
  history: PerformanceMetrics[];
  targetFPS: number;
}> = ({ history, targetFPS }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || history.length === 0) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw target FPS line
    ctx.strokeStyle = '#ff0000';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    const targetY = canvas.height - (targetFPS / 120) * canvas.height;
    ctx.beginPath();
    ctx.moveTo(0, targetY);
    ctx.lineTo(canvas.width, targetY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw FPS curve
    ctx.strokeStyle = '#00aa00';
    ctx.lineWidth = 2;
    ctx.beginPath();

    const dataPoints = history.slice(-60); // Last 60 frames
    const stepX = canvas.width / Math.max(1, dataPoints.length - 1);

    dataPoints.forEach((metrics, index) => {
      const x = index * stepX;
      const y = canvas.height - (Math.min(metrics.frameRate, 120) / 120) * canvas.height;
      
      if (index === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    });

    ctx.stroke();

    // Draw labels
    ctx.fillStyle = '#333';
    ctx.font = '10px sans-serif';
    ctx.fillText(`Target: ${targetFPS} FPS`, 5, 15);
    if (dataPoints.length > 0) {
      ctx.fillText(`Current: ${dataPoints[dataPoints.length - 1].frameRate.toFixed(1)} FPS`, 5, 30);
    }
  }, [history, targetFPS]);

  return <canvas ref={canvasRef} width={300} height={150} style={{ width: '100%', height: '100%' }} />;
};

export default PerformanceShowcase;