#!/usr/bin/env python3
"""
Quick test script to verify Gemini API key is working
"""
import os
import sys

def test_gemini_api():
    print("=" * 50)
    print("Testing Gemini API Configuration")
    print("=" * 50)

    # Check if API key is set
    api_key = os.getenv("GEMINI_API_KEY", "")

    if not api_key:
        print("❌ GEMINI_API_KEY not found in environment")
        print("\nPlease set it in backend/.env file:")
        print("GEMINI_API_KEY=your_api_key_here")
        return False

    print(f"✅ GEMINI_API_KEY found: {api_key[:20]}...")

    # Try to import and configure
    try:
        import google.generativeai as genai
        print("✅ google.generativeai package installed")
    except ImportError:
        print("❌ google.generativeai not installed")
        print("\nRun: pip install google-generativeai")
        return False

    # Try to configure and test
    try:
        genai.configure(api_key=api_key)
        # Use gemini-1.5-flash (gemini-pro is deprecated)
        model = genai.GenerativeModel('gemini-1.5-flash')
        print("✅ Gemini API configured successfully (using gemini-1.5-flash)")

        # Test with a simple prompt
        print("\nTesting API with simple question...")
        response = model.generate_content("What is an exoplanet in one sentence?")
        print(f"✅ API Response: {response.text}")

        print("\n" + "=" * 50)
        print("SUCCESS! Gemini API is working correctly! 🎉")
        print("=" * 50)
        return True

    except Exception as e:
        print(f"❌ Error testing Gemini API: {e}")
        print("\nPossible issues:")
        print("1. Invalid API key")
        print("2. API quota exceeded")
        print("3. Network connection issue")
        return False

if __name__ == "__main__":
    # Load .env file if it exists
    try:
        from dotenv import load_dotenv
        load_dotenv()
        print("Loaded .env file")
    except ImportError:
        print("python-dotenv not installed (optional)")

    success = test_gemini_api()
    sys.exit(0 if success else 1)
