# syntax=docker/dockerfile:1

FROM maven:3.9-eclipse-temurin-17-alpine AS builder
WORKDIR /app

# Cache Maven dependencies before copying source
COPY pom.xml .
RUN mvn dependency:go-offline -B

COPY src ./src
RUN mvn package -DskipTests -B

FROM eclipse-temurin:17-jre-alpine
WORKDIR /app

# The JDBC URL sets serverTimezone=Asia/Ho_Chi_Minh; a UTC JVM would shift DATETIME values by 7 hours
ENV TZ=Asia/Ho_Chi_Minh

RUN addgroup -S app && adduser -S app -G app
COPY --from=builder --chown=app:app /app/target/cinema-management-*.jar app.jar

USER app
EXPOSE 8080

ENTRYPOINT ["java", "-jar", "app.jar"]
