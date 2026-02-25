#!/bin/bash

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="$PROJECT_ROOT/.env"
ENV_EXAMPLE="$PROJECT_ROOT/.env.example"

echo "🔍 Checking .env configuration..."
echo ""

# Check if .env exists
if [ ! -f "$ENV_FILE" ]; then
    echo "⚠️  .env file not found!"
    echo ""

    # Offer to copy from example if it exists
    if [ -f "$ENV_EXAMPLE" ]; then
        echo "Would you like to create .env from .env.example? (y/n)"
        read -r response

        if [[ "$response" =~ ^[Yy]$ ]]; then
            cp "$ENV_EXAMPLE" "$ENV_FILE"
            echo "✅ Created .env from .env.example"
            echo ""
            echo "⚠️  IMPORTANT: Edit .env and add your actual credentials!"
            echo ""
            echo "Required variables:"
            echo "  - VITE_SUPABASE_URL"
            echo "  - VITE_SUPABASE_ANON_KEY"
            echo ""
            echo "Optional variables:"
            echo "  - VITE_SUPABASE_SERVICE_ROLE_KEY"
            echo ""
            echo "See .env.example for detailed instructions."
        else
            echo ""
            echo "Please create a .env file with your Supabase credentials:"
            echo ""
            echo "  cp .env.example .env"
            echo ""
            echo "Then edit .env with your actual values."
        fi
    else
        echo "Please create a .env file with the following required variables:"
        echo ""
        echo "  VITE_SUPABASE_URL=your_supabase_url"
        echo "  VITE_SUPABASE_ANON_KEY=your_anon_key"
        echo "  VITE_SUPABASE_SERVICE_ROLE_KEY=your_service_key (optional)"
        echo ""
        echo "For local development, see LOCAL_DEVELOPMENT.md"
        echo "For production setup, see README.md"
    fi

    exit 1
fi

# Check if .env is readable
if [ ! -r "$ENV_FILE" ]; then
    echo "❌ .env file is not readable!"
    echo ""
    echo "Try making it readable:"
    echo "  chmod 644 .env"
    exit 1
fi

# Parse required variables
REQUIRED_VARS=("VITE_SUPABASE_URL" "VITE_SUPABASE_ANON_KEY")
missing_vars=()
empty_vars=()

for var in "${REQUIRED_VARS[@]}"; do
    if ! grep -q "^${var}=" "$ENV_FILE"; then
        missing_vars+=("$var")
    else
        value=$(grep "^${var}=" "$ENV_FILE" | cut -d '=' -f 2- | xargs)
        if [ -z "$value" ]; then
            empty_vars+=("$var")
        fi
    fi
done

# Report issues
has_issues=false

if [ ${#missing_vars[@]} -gt 0 ]; then
    has_issues=true
    echo "❌ Missing required variables in .env:"
    for var in "${missing_vars[@]}"; do
        echo "  - $var"
    done
    echo ""
fi

if [ ${#empty_vars[@]} -gt 0 ]; then
    has_issues=true
    echo "❌ Empty required variables in .env:"
    for var in "${empty_vars[@]}"; do
        echo "  - $var"
    done
    echo ""
fi

if [ "$has_issues" = true ]; then
    echo "Please edit .env and add the missing/empty values."
    echo "See .env.example for configuration templates."
    echo ""
    exit 1
fi

# Extract and display project info
SUPABASE_URL=$(grep "^VITE_SUPABASE_URL=" "$ENV_FILE" | cut -d '=' -f 2- | xargs)

if [[ "$SUPABASE_URL" == *"localhost"* ]] || [[ "$SUPABASE_URL" == *"127.0.0.1"* ]]; then
    echo "✅ Local development configuration detected"
    echo "   URL: $SUPABASE_URL"
elif [[ "$SUPABASE_URL" =~ https://([a-z0-9]+)\.supabase\.co ]]; then
    project_ref="${BASH_REMATCH[1]}"
    echo "✅ Supabase project configured"
    echo "   Project: $project_ref"
    echo "   URL: $SUPABASE_URL"
else
    echo "✅ Custom database configuration detected"
    echo "   URL: $SUPABASE_URL"
fi

# Check for service key
if grep -q "^VITE_SUPABASE_SERVICE_ROLE_KEY=" "$ENV_FILE"; then
    service_key=$(grep "^VITE_SUPABASE_SERVICE_ROLE_KEY=" "$ENV_FILE" | cut -d '=' -f 2- | xargs)
    if [ -n "$service_key" ]; then
        echo "   Service key: configured ✓"
    fi
fi

echo ""
echo "✅ Environment configuration is valid"
echo ""
echo "💡 Tips:"
echo "  - Validate config: npm run validate-env"
echo "  - Check connection: npm run dev (then check console)"
echo "  - For local dev: see LOCAL_DEVELOPMENT.md"
echo ""
