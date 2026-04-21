FROM node:18-alpine

WORKDIR /app

# Install build dependencies for better-sqlite3
RUN apk add --no-cache python3 make g++ sqlite-dev

COPY package*.json ./
RUN npm install --production

COPY . .

# We map our DB to /app/data so we can mount a volume
ENV DB_PATH=/app/data/app.db

EXPOSE 3090

CMD ["npm", "start"]
