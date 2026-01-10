FROM python:3.11-slim

WORKDIR /app

# Install dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy source code
COPY . .

# Build arguments - React env vars must be available at build time
ARG MONGO_URL
ARG DB_NAME
ARG FIREBASE_CREDENTIALS_JSON
ARG CORS_ORIGINS

# Set environment variables for build
ENV MONGO_URL=$MONGO_URL
ENV DB_NAME=$DB_NAME
ENV FIREBASE_CREDENTIALS_JSON=$FIREBASE_CREDENTIALS_JSON
ENV CORS_ORIGINS=$CORS_ORIGINS

# Expose port
EXPOSE 8001

# Run the application
CMD ["uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8001"]
