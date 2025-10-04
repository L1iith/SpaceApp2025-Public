# Backend Dockerfile for FalsePositiveHunter
FROM python:3.11-slim

# Set working directory
WORKDIR /app

# Install system dependencies
RUN apt-get update && apt-get install -y \
    gcc \
    g++ \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements and install Python dependencies
COPY requirements.txt .

# Upgrade pip and install wheel for better package handling
RUN pip install --no-cache-dir --upgrade pip setuptools wheel

# Install requirements with retry logic and extended timeout
RUN --mount=type=cache,target=/root/.cache/pip \
    pip install --default-timeout=600 -r requirements.txt

# Copy application code
COPY . .

# Copy KOI data file (will be mounted via docker-compose)
# The file will be available at /app/data/cumulative_2025.10.03_04.35.46.csv

# Create directories for models and data
RUN mkdir -p /app/models /app/data/processed

# Set environment variables
ENV MODEL_PATH=/app/models
ENV DATA_PATH=/app/data
ENV PYTHONPATH=/app

# Expose port
EXPOSE 8000

# Health check
HEALTHCHECK --interval=30s --timeout=30s --start-period=5s --retries=3 \
    CMD python -c "import requests; requests.get('http://localhost:8000/health')" || exit 1

# Start the application
CMD ["uvicorn", "api.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]