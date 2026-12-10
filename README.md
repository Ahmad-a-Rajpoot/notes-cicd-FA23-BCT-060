# Notes CI/CD

A small Node.js (Express) notes app backed by PostgreSQL, built, deployed and tested by a Jenkins pipeline on AWS EC2.

Pipeline stages: ESLint, npm build, Docker deployment (app and database containers), Selenium tests in their own container, and an email with the JUnit report attached.
