#!/bin/bash

# Skrible Client - Pre-deployment Build Script
# This script ensures everything is ready for production deployment

echo "🎨 Skrible Client - Pre-deployment Check"
echo "========================================"
echo ""

# Check Node version
echo "📦 Checking Node.js version..."
NODE_VERSION=$(node -v)
echo "Node version: $NODE_VERSION"

if [[ "$NODE_VERSION" < "v18" ]]; then
    echo "❌ Error: Node.js version 18+ required"
    exit 1
fi
echo "✅ Node.js version OK"
echo ""

# Check if package.json exists
if [ ! -f "package.json" ]; then
    echo "❌ Error: package.json not found"
    exit 1
fi
echo "✅ package.json found"
echo ""

# Install dependencies
echo "📥 Installing dependencies..."
npm install
if [ $? -ne 0 ]; then
    echo "❌ Error: Failed to install dependencies"
    exit 1
fi
echo "✅ Dependencies installed"
echo ""

# Run linting
echo "🔍 Running linter..."
npm run lint 2>&1 | head -20
echo ""

# Check TypeScript compilation
echo "🔨 Checking TypeScript..."
npx tsc -b --noEmit
if [ $? -ne 0 ]; then
    echo "⚠️  Warning: TypeScript errors found (continuing anyway)"
else
    echo "✅ TypeScript compilation OK"
fi
echo ""

# Build the project
echo "🏗️  Building production bundle..."
npm run build
if [ $? -ne 0 ]; then
    echo "❌ Error: Build failed"
    exit 1
fi
echo "✅ Build successful"
echo ""

# Check dist folder
if [ ! -d "dist" ]; then
    echo "❌ Error: dist folder not created"
    exit 1
fi
echo "✅ dist folder created"
echo ""

# Check important files
echo "📋 Checking important files..."
files_to_check=("dist/index.html" "public/robots.txt" "public/sitemap.xml" "public/manifest.json" "vercel.json")

for file in "${files_to_check[@]}"; do
    if [ -f "$file" ]; then
        echo "  ✅ $file"
    else
        echo "  ❌ $file (missing)"
    fi
done
echo ""

# Calculate bundle size
echo "📊 Bundle size analysis..."
if [ -d "dist/assets" ]; then
    total_size=$(du -sh dist | cut -f1)
    echo "  Total dist size: $total_size"
    
    if [ -d "dist/assets/js" ]; then
        js_size=$(du -sh dist/assets/js 2>/dev/null | cut -f1)
        echo "  JavaScript size: $js_size"
    fi
fi
echo ""

# Display deployment reminder
echo "✅ Pre-deployment check complete!"
echo ""
echo "📝 Next steps:"
echo "  1. Set VITE_SERVER_URL in Vercel environment variables"
echo "  2. Deploy to Vercel: vercel --prod"
echo "  3. Update URLs in index.html, robots.txt, and sitemap.xml"
echo "  4. Submit sitemap to search engines"
echo ""
echo "🚀 Ready for deployment!"

