#!/bin/bash

echo "🔍 Checking .env configuration..."
echo ""

if [ ! -f .env ]; then
    echo "❌ .env file not found!"
    echo ""
    echo "Please create a .env file with your database credentials."
    echo "You can copy .env.example as a starting point:"
    echo ""
    echo "  cp .env.example .env"
    echo ""
    echo "Then edit .env with your actual credentials."
    exit 1
fi

REQUIRED_VARS=("VITE_SUPABASE_URL" "VITE_SUPABASE_ANON_KEY")

missing_vars=()

for var in "${REQUIRED_VARS[@]}"; do
    if ! grep -q "^${var}=" .env; then
        missing_vars+=("$var")
    fi
done

if [ ${#missing_vars[@]} -gt 0 ]; then
    echo "❌ Missing required environment variables:"
    for var in "${missing_vars[@]}"; do
        echo "  - $var"
    done
    echo ""
    echo "Please add these variables to your .env file."
    echo "See .env.example for configuration templates."
    exit 1
fi

source .env

if [ -z "$VITE_SUPABASE_URL" ] || [ -z "$VITE_SUPABASE_ANON_KEY" ]; then
    echo "❌ Required environment variables are empty!"
    echo ""
    echo "Please ensure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY"
    echo "are set to valid values in your .env file."
    exit 1
fi

if [[ "$VITE_SUPABASE_URL" == *"localhost"* ]] || [[ "$VITE_SUPABASE_URL" == *"127.0.0.1"* ]]; then
    echo "✅ Local development configuration detected"
    echo "   URL: $VITE_SUPABASE_URL"
elif [[ "$VITE_SUPABASE_URL" == *".supabase.co"* ]]; then
    echo "✅ Production Supabase configuration detected"
    echo "   URL: $VITE_SUPABASE_URL"
else
    echo "✅ Custom database configuration detected"
    echo "   URL: $VITE_SUPABASE_URL"
fi

echo ""
echo "✅ Environment configuration is valid"
echo ""
