#!/bin/bash

# Quick Setup Script for Artifact Registry
# Run this once to set up the repository and permissions

set -e

echo "🔧 Artifact Registry Setup Script"
echo "=================================="
echo ""

# Check if PROJECT_ID is set
if [ -z "$PROJECT_ID" ]; then
    echo "❌ ERROR: PROJECT_ID not set"
    echo "Please run: export PROJECT_ID=your-project-id"
    exit 1
fi

echo "Using PROJECT_ID: $PROJECT_ID"
echo ""

# Service account email
SA_EMAIL="github-actions@${PROJECT_ID}.iam.gserviceaccount.com"

echo "📦 Step 1: Enabling Artifact Registry API..."
if gcloud services enable artifactregistry.googleapis.com --project=$PROJECT_ID 2>/dev/null; then
    echo "✅ Artifact Registry API enabled"
else
    echo "⚠️  API might already be enabled"
fi
echo ""

echo "📦 Step 2: Creating Artifact Registry repository..."
if gcloud artifacts repositories create skrible \
    --repository-format=docker \
    --location=us-central1 \
    --description="Docker images for Skrible application" \
    --project=$PROJECT_ID 2>/dev/null; then
    echo "✅ Repository 'skrible' created successfully"
else
    echo "⚠️  Repository might already exist (this is OK)"
fi
echo ""

echo "🔐 Step 3: Granting Artifact Registry permissions..."

# Grant writer role (for pushing images) - this is what we actually need
gcloud artifacts repositories add-iam-policy-binding skrible \
    --location=us-central1 \
    --member="serviceAccount:$SA_EMAIL" \
    --role="roles/artifactregistry.writer" \
    --project=$PROJECT_ID

echo "✅ Granted artifactregistry.writer role"
echo ""

# Also grant reader role for good measure
gcloud artifacts repositories add-iam-policy-binding skrible \
    --location=us-central1 \
    --member="serviceAccount:$SA_EMAIL" \
    --role="roles/artifactregistry.reader" \
    --project=$PROJECT_ID

echo "✅ Granted artifactregistry.reader role"
echo ""

echo "📋 Step 4: Verifying setup..."
echo ""
echo "Repository details:"
gcloud artifacts repositories describe skrible \
    --location=us-central1 \
    --project=$PROJECT_ID

echo ""
echo "═══════════════════════════════════════════"
echo "✅ Setup Complete!"
echo "═══════════════════════════════════════════"
echo ""
echo "You can now push to this repository:"
echo "  us-central1-docker.pkg.dev/$PROJECT_ID/skrible/skrible-server"
echo ""
echo "Next step: Re-run your GitHub Actions workflow"
echo ""

