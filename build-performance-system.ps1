#Requires -Version 5.1

<#
.SYNOPSIS
    Advanced Build and Test Automation for Excalidraw Performance Optimization System

.DESCRIPTION
    Comprehensive PowerShell script for building, testing, and deploying the Advanced Canvas
    Performance Optimization System for Excalidraw. Includes automated testing, linting,
    type checking, performance benchmarking, and deployment preparation.

.PARAMETER Action
    The action to perform: Build, Test, Benchmark, Lint, TypeCheck, Package, Deploy, or All

.PARAMETER Configuration
    Build configuration: Development or Production (default: Development)

.PARAMETER Verbose
    Enable verbose output for detailed logging

.EXAMPLE
    .\build-performance-system.ps1 -Action All -Configuration Production -Verbose

.NOTES
    Author: ADCarthan88
    Version: 1.0.0
    Created: October 2025
#>

param(
    [Parameter(Mandatory=$false)]
    [ValidateSet("Build", "Test", "Benchmark", "Lint", "TypeCheck", "Package", "Deploy", "All")]
    [string]$Action = "All",

    [Parameter(Mandatory=$false)]
    [ValidateSet("Development", "Production")]
    [string]$Configuration = "Development",

    [Parameter(Mandatory=$false)]
    [switch]$Verbose
)

# Global Configuration
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"

$script:Config = @{
    ProjectName = "Excalidraw Performance Optimization System"
    Version = "1.0.0"
    Author = "ADCarthan88"
    RootPath = $PSScriptRoot
    SourcePath = Join-Path $PSScriptRoot "packages\excalidraw\performance"
    TestPath = Join-Path $PSScriptRoot "packages\excalidraw\performance\performance.test.ts"
    ExamplesPath = Join-Path $PSScriptRoot "examples\performance-showcase"
    BuildPath = Join-Path $PSScriptRoot "dist\performance"
    ReportsPath = Join-Path $PSScriptRoot "reports"
    NodeModulesPath = Join-Path $PSScriptRoot "node_modules"
    PackageJsonPath = Join-Path $PSScriptRoot "package.json"
    TsConfigPath = Join-Path $PSScriptRoot "tsconfig.json"
    StartTime = Get-Date
}

# Logging functions
function Write-Header {
    param([string]$Title)
    Write-Host ""
    Write-Host "=" * 80 -ForegroundColor Cyan
    Write-Host " $Title" -ForegroundColor Cyan
    Write-Host "=" * 80 -ForegroundColor Cyan
    Write-Host ""
}

function Write-Step {
    param([string]$Message)
    Write-Host "🔧 $Message" -ForegroundColor Green
}

function Write-Info {
    param([string]$Message)
    if ($Verbose) {
        Write-Host "ℹ️  $Message" -ForegroundColor Blue
    }
}

function Write-Warning {
    param([string]$Message)
    Write-Host "⚠️  $Message" -ForegroundColor Yellow
}

function Write-Error {
    param([string]$Message)
    Write-Host "❌ $Message" -ForegroundColor Red
}

function Write-Success {
    param([string]$Message)
    Write-Host "✅ $Message" -ForegroundColor Green
}

# Utility functions
function Test-Command {
    param([string]$Command)
    try {
        Get-Command $Command -ErrorAction Stop | Out-Null
        return $true
    } catch {
        return $false
    }
}

function Invoke-SafeCommand {
    param(
        [string]$Command,
        [string]$Arguments = "",
        [string]$WorkingDirectory = $script:Config.RootPath,
        [switch]$IgnoreErrors
    )
    
    Write-Info "Executing: $Command $Arguments"
    
    try {
        $originalLocation = Get-Location
        Set-Location $WorkingDirectory
        
        if ($Arguments) {
            $result = Invoke-Expression "$Command $Arguments"
        } else {
            $result = Invoke-Expression $Command
        }
        
        Set-Location $originalLocation
        return $result
    } catch {
        Set-Location $originalLocation
        if (-not $IgnoreErrors) {
            Write-Error "Command failed: $Command $Arguments"
            Write-Error $_.Exception.Message
            throw
        }
        return $null
    }
}

function Test-Prerequisites {
    Write-Step "Checking prerequisites..."
    
    $prerequisites = @(
        @{ Command = "node"; Name = "Node.js"; MinVersion = "18.0.0" },
        @{ Command = "npm"; Name = "npm"; MinVersion = "8.0.0" },
        @{ Command = "yarn"; Name = "Yarn"; MinVersion = "1.22.0" }
    )
    
    $allMet = $true
    
    foreach ($prereq in $prerequisites) {
        if (Test-Command $prereq.Command) {
            try {
                $versionOutput = Invoke-SafeCommand $prereq.Command "--version"
                $version = $versionOutput -replace '^v', '' -replace '\s.*$', ''
                Write-Info "$($prereq.Name): $version ✅"
                
                # Version comparison would go here in a production script
                
            } catch {
                Write-Warning "Could not determine $($prereq.Name) version"
            }
        } else {
            Write-Error "$($prereq.Name) not found"
            $allMet = $false
        }
    }
    
    if (-not $allMet) {
        throw "Prerequisites not met. Please install missing dependencies."
    }
    
    Write-Success "All prerequisites met"
}

function Install-Dependencies {
    Write-Step "Installing dependencies..."
    
    if (-not (Test-Path $script:Config.NodeModulesPath)) {
        Write-Info "Node modules not found, installing..."
        Invoke-SafeCommand "yarn" "install --frozen-lockfile"
    } else {
        Write-Info "Checking for dependency updates..."
        $packageModified = (Get-Item $script:Config.PackageJsonPath).LastWriteTime
        $nodeModulesModified = (Get-Item $script:Config.NodeModulesPath).LastWriteTime
        
        if ($packageModified -gt $nodeModulesModified) {
            Write-Info "Package.json newer than node_modules, updating..."
            Invoke-SafeCommand "yarn" "install --frozen-lockfile"
        } else {
            Write-Info "Dependencies up to date"
        }
    }
    
    Write-Success "Dependencies ready"
}

function Invoke-TypeCheck {
    Write-Step "Running TypeScript type checking..."
    
    try {
        Invoke-SafeCommand "yarn" "tsc --noEmit --project $($script:Config.TsConfigPath)"
        Write-Success "Type checking passed"
        return $true
    } catch {
        Write-Error "Type checking failed"
        return $false
    }
}

function Invoke-Linting {
    Write-Step "Running ESLint..."
    
    $lintPaths = @(
        $script:Config.SourcePath,
        $script:Config.ExamplesPath
    )
    
    $success = $true
    
    foreach ($path in $lintPaths) {
        if (Test-Path $path) {
            try {
                Write-Info "Linting: $path"
                Invoke-SafeCommand "yarn" "eslint `"$path`" --ext .ts,.tsx --format stylish"
                Write-Info "✅ Linting passed for $path"
            } catch {
                Write-Error "❌ Linting failed for $path"
                $success = $false
            }
        }
    }
    
    if ($success) {
        Write-Success "All linting checks passed"
    } else {
        Write-Error "Some linting checks failed"
    }
    
    return $success
}

function Invoke-Tests {
    Write-Step "Running test suite..."
    
    # Ensure reports directory exists
    if (-not (Test-Path $script:Config.ReportsPath)) {
        New-Item -ItemType Directory -Path $script:Config.ReportsPath -Force | Out-Null
    }
    
    $testArgs = @(
        "vitest run"
        "--coverage"
        "--reporter=verbose"
        "--reporter=junit"
        "--outputFile=$($script:Config.ReportsPath)\test-results.xml"
        $script:Config.TestPath
    )
    
    try {
        Invoke-SafeCommand "yarn" ($testArgs -join " ")
        Write-Success "All tests passed"
        return $true
    } catch {
        Write-Error "Some tests failed"
        return $false
    }
}

function Invoke-PerformanceBenchmarks {
    Write-Step "Running performance benchmarks..."
    
    # Create a simple benchmark script
    $benchmarkScript = @"
import { describe, it, expect } from 'vitest';
import { ViewportCuller } from '../ViewportCuller';
import { LevelOfDetailManager } from '../LevelOfDetailManager';
import { CanvasPool } from '../CanvasPool';
import { PerformanceMonitor } from '../PerformanceMonitor';

describe('Performance Benchmarks', () => {
  it('viewport culling performance', () => {
    const culler = new ViewportCuller();
    const elements = Array(1000).fill(0).map((_, i) => ({
      id: `element-${i}`,
      type: 'rectangle',
      x: (i % 50) * 20,
      y: Math.floor(i / 50) * 20,
      width: 15,
      height: 15
    }));
    
    const bounds = {
      left: 0, top: 0, right: 500, bottom: 500,
      width: 500, height: 500
    };
    
    const startTime = performance.now();
    const result = culler.cullElements(elements, bounds);
    const endTime = performance.now();
    
    console.log(`Culling 1000 elements took: ${endTime - startTime}ms`);
    expect(endTime - startTime).toBeLessThan(10); // Should be under 10ms
    
    culler.dispose();
  });

  it('canvas pool performance', () => {
    const pool = new CanvasPool(10);
    
    const startTime = performance.now();
    
    // Acquire and release 100 canvases
    for (let i = 0; i < 100; i++) {
      const pooledCanvas = pool.acquire(100, 100);
      pool.release(pooledCanvas);
    }
    
    const endTime = performance.now();
    
    console.log(`100 acquire/release cycles took: ${endTime - startTime}ms`);
    expect(endTime - startTime).toBeLessThan(50); // Should be under 50ms
    
    pool.dispose();
  });
});
"@

    $benchmarkPath = Join-Path $script:Config.SourcePath "benchmark.test.ts"
    
    try {
        $benchmarkScript | Out-File -FilePath $benchmarkPath -Encoding UTF8
        
        Invoke-SafeCommand "yarn" "vitest run $benchmarkPath --reporter=verbose"
        
        Write-Success "Performance benchmarks completed"
        return $true
    } catch {
        Write-Error "Performance benchmarks failed"
        return $false
    } finally {
        if (Test-Path $benchmarkPath) {
            Remove-Item $benchmarkPath -Force
        }
    }
}

function Invoke-Build {
    Write-Step "Building project..."
    
    # Clean build directory
    if (Test-Path $script:Config.BuildPath) {
        Remove-Item $script:Config.BuildPath -Recurse -Force
    }
    New-Item -ItemType Directory -Path $script:Config.BuildPath -Force | Out-Null
    
    try {
        # Build TypeScript
        $buildArgs = if ($Configuration -eq "Production") {
            "tsc --project $($script:Config.TsConfigPath) --outDir $($script:Config.BuildPath) --declaration"
        } else {
            "tsc --project $($script:Config.TsConfigPath) --outDir $($script:Config.BuildPath) --declaration --sourceMap"
        }
        
        Invoke-SafeCommand "yarn" $buildArgs
        
        # Copy additional files
        $filesToCopy = @(
            @{ Source = Join-Path $script:Config.SourcePath "README.md"; Dest = Join-Path $script:Config.BuildPath "README.md" }
        )
        
        foreach ($file in $filesToCopy) {
            if (Test-Path $file.Source) {
                Copy-Item $file.Source $file.Dest -Force
                Write-Info "Copied: $($file.Source) -> $($file.Dest)"
            }
        }
        
        Write-Success "Build completed successfully"
        return $true
    } catch {
        Write-Error "Build failed"
        return $false
    }
}

function Invoke-PackageCreation {
    Write-Step "Creating distribution package..."
    
    try {
        # Create package structure
        $packageStructure = @(
            "dist",
            "dist/types",
            "dist/examples"
        )
        
        foreach ($dir in $packageStructure) {
            $fullPath = Join-Path $script:Config.BuildPath $dir
            if (-not (Test-Path $fullPath)) {
                New-Item -ItemType Directory -Path $fullPath -Force | Out-Null
            }
        }
        
        # Create package.json for the performance module
        $performancePackageJson = @{
            name = "@excalidraw/performance-optimization"
            version = $script:Config.Version
            description = "Advanced Canvas Performance Optimization System for Excalidraw"
            main = "index.js"
            types = "index.d.ts"
            author = $script:Config.Author
            license = "MIT"
            keywords = @(
                "excalidraw",
                "performance",
                "canvas",
                "optimization",
                "viewport-culling",
                "level-of-detail",
                "canvas-pooling"
            )
            peerDependencies = @{
                "@excalidraw/excalidraw" = "^0.18.0"
                "react" = "^18.0.0"
            }
            files = @(
                "*.js",
                "*.d.ts",
                "types/",
                "README.md"
            )
        } | ConvertTo-Json -Depth 10
        
        $packageJsonPath = Join-Path $script:Config.BuildPath "package.json"
        $performancePackageJson | Out-File -FilePath $packageJsonPath -Encoding UTF8
        
        Write-Success "Package created successfully"
        return $true
    } catch {
        Write-Error "Package creation failed"
        return $false
    }
}

function Invoke-QualityGate {
    Write-Step "Running quality gate checks..."
    
    $checks = @()
    
    # Type checking
    $checks += @{
        Name = "TypeScript Type Checking"
        Result = Invoke-TypeCheck
    }
    
    # Linting
    $checks += @{
        Name = "ESLint"
        Result = Invoke-Linting
    }
    
    # Tests
    $checks += @{
        Name = "Unit Tests"
        Result = Invoke-Tests
    }
    
    # Performance benchmarks
    $checks += @{
        Name = "Performance Benchmarks"
        Result = Invoke-PerformanceBenchmarks
    }
    
    # Summary
    Write-Header "Quality Gate Results"
    
    $passed = 0
    $total = $checks.Count
    
    foreach ($check in $checks) {
        $status = if ($check.Result) { "✅ PASS" } else { "❌ FAIL" }
        Write-Host "$($check.Name): $status"
        if ($check.Result) { $passed++ }
    }
    
    Write-Host ""
    Write-Host "Quality Gate: $passed/$total checks passed" -ForegroundColor $(if ($passed -eq $total) { "Green" } else { "Red" })
    
    return $passed -eq $total
}

function Show-Summary {
    $endTime = Get-Date
    $duration = $endTime - $script:Config.StartTime
    
    Write-Header "Build Summary"
    
    Write-Host "Project: $($script:Config.ProjectName)" -ForegroundColor Cyan
    Write-Host "Version: $($script:Config.Version)" -ForegroundColor Cyan
    Write-Host "Configuration: $Configuration" -ForegroundColor Cyan
    Write-Host "Duration: $($duration.ToString('mm\:ss'))" -ForegroundColor Cyan
    Write-Host "Completed: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')" -ForegroundColor Cyan
    
    Write-Host ""
    Write-Host "📁 Output Locations:" -ForegroundColor Yellow
    Write-Host "  Build: $($script:Config.BuildPath)" -ForegroundColor Gray
    Write-Host "  Reports: $($script:Config.ReportsPath)" -ForegroundColor Gray
    
    Write-Host ""
    Write-Host "🚀 Advanced Canvas Performance Optimization System ready!" -ForegroundColor Green
    Write-Host "   - Viewport Culling: Intelligent off-screen element skipping" -ForegroundColor Gray
    Write-Host "   - Level of Detail: Dynamic quality adjustment" -ForegroundColor Gray
    Write-Host "   - Canvas Pooling: Efficient context reuse" -ForegroundColor Gray
    Write-Host "   - Performance Monitoring: Real-time metrics tracking" -ForegroundColor Gray
}

# Main execution
function Main {
    try {
        Write-Header "$($script:Config.ProjectName) v$($script:Config.Version)"
        
        Write-Host "🔧 Action: $Action" -ForegroundColor Magenta
        Write-Host "🏗️  Configuration: $Configuration" -ForegroundColor Magenta
        Write-Host "📁 Root Path: $($script:Config.RootPath)" -ForegroundColor Magenta
        Write-Host ""
        
        # Always check prerequisites and install dependencies
        Test-Prerequisites
        Install-Dependencies
        
        $success = $true
        
        switch ($Action) {
            "Build" {
                $success = Invoke-Build
            }
            "Test" {
                $success = Invoke-Tests
            }
            "Benchmark" {
                $success = Invoke-PerformanceBenchmarks
            }
            "Lint" {
                $success = Invoke-Linting
            }
            "TypeCheck" {
                $success = Invoke-TypeCheck
            }
            "Package" {
                $success = Invoke-Build -and (Invoke-PackageCreation)
            }
            "Deploy" {
                $success = (Invoke-QualityGate) -and (Invoke-Build) -and (Invoke-PackageCreation)
            }
            "All" {
                $success = (Invoke-QualityGate) -and (Invoke-Build) -and (Invoke-PackageCreation)
            }
        }
        
        Show-Summary
        
        if ($success) {
            Write-Success "🎉 All operations completed successfully!"
            exit 0
        } else {
            Write-Error "❌ Some operations failed. Check the output above."
            exit 1
        }
        
    } catch {
        Write-Error "❌ Critical error: $($_.Exception.Message)"
        Write-Host $_.ScriptStackTrace -ForegroundColor Red
        exit 1
    }
}

# Execute main function
Main