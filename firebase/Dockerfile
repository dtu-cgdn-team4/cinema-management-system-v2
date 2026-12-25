# syntax=docker/dockerfile:1

FROM eclipse-temurin:17-jre-alpine

RUN apk add --no-cache nodejs npm wget \
    && npm install -g firebase-tools@15.39.0 \
    && npm cache clean --force

WORKDIR /firebase

# Bind to 0.0.0.0 so backend container and host browser can reach Auth Emulator on port 9099
RUN printf '{\n  "emulators": {\n    "auth": {\n      "host": "0.0.0.0",\n      "port": 9099\n    }\n  }\n}\n' > firebase.json

EXPOSE 9099

CMD ["sh", "-c", "firebase emulators:start --only auth --project ${FIREBASE_PROJECT_ID:-demo-cinema}"]
