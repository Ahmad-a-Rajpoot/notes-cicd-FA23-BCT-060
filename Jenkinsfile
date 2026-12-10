pipeline {
    agent any

    triggers {
        githubPush()
    }

    environment {
        APP_IMAGE   = 'notes-web'
        TEST_IMAGE  = 'notes-selenium'
        APP_NAME    = 'notes-web'
        DB_NAME_C   = 'notes-db'
        NETWORK     = 'notes-net'
        APP_PORT    = '80'
        EMAIL_TO    = 'ahmadarajpoot87@gmail.com'
    }

    stages {

        stage('Code Linting') {
            steps {
                checkout scm
                sh '''
                    rm -rf reports
                    mkdir -p reports

                    docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp \
                        -v "$WORKSPACE:/src" -w /src/app node:20-alpine sh -c '
                            npm ci --no-audit --no-fund &&
                            { npx eslint . --format junit --output-file /src/reports/eslint.xml || true; } &&
                            echo "----- ESLint results -----" &&
                            npx eslint . --max-warnings 0 &&
                            echo "ESLint: no problems found"
                        '
                '''
            }
            post {
                always {
                    junit allowEmptyResults: true, testResults: 'reports/eslint.xml'
                }
            }
        }

        stage('Code Build') {
            steps {
                // Installs dependencies (npm ci) and runs "npm run build".
                // A failure here stops the pipeline before anything is deployed.
                sh 'docker build --target build -t ${APP_IMAGE}-build:${BUILD_NUMBER} .'
            }
        }

        stage('Containerized Deployment') {
            steps {
                sh '''
                    # Application image
                    docker build -t ${APP_IMAGE}:${BUILD_NUMBER} .

                    # Database password is generated once on the server, never stored in Git
                    PW_FILE="$JENKINS_HOME/.notes_db_password"
                    [ -f "$PW_FILE" ] || (umask 077; openssl rand -hex 16 > "$PW_FILE")

                    docker network inspect ${NETWORK} >/dev/null 2>&1 || docker network create ${NETWORK}

                    # Database server in its own container, data kept in a named volume
                    docker rm -f ${DB_NAME_C} 2>/dev/null || true
                    set +x
                    docker run -d --name ${DB_NAME_C} --network ${NETWORK} --restart unless-stopped \
                        -e POSTGRES_DB=notesdb -e POSTGRES_USER=notes \
                        -e POSTGRES_PASSWORD="$(cat $PW_FILE)" \
                        -v notes_data:/var/lib/postgresql/data \
                        postgres:16-alpine

                    # Web application in a second container on the same network
                    docker rm -f ${APP_NAME} 2>/dev/null || true
                    docker run -d --name ${APP_NAME} --network ${NETWORK} --restart unless-stopped \
                        -p ${APP_PORT}:3000 \
                        -e DB_HOST=${DB_NAME_C} -e DB_NAME=notesdb -e DB_USER=notes \
                        -e DB_PASSWORD="$(cat $PW_FILE)" \
                        ${APP_IMAGE}:${BUILD_NUMBER}
                    set -x

                    # Verify the app answers on its port and can reach the database
                    for i in $(seq 1 30); do
                        curl -sf http://localhost:${APP_PORT}/health && break
                        sleep 2
                    done
                    echo
                    curl -sf http://localhost:${APP_PORT}/health
                    echo
                    docker ps --filter name=notes- --format 'table {{.Names}}\\t{{.Image}}\\t{{.Status}}\\t{{.Ports}}'
                '''
            }
        }

        stage('Containerized Selenium Testing') {
            steps {
                sh '''
                    docker build -t ${TEST_IMAGE}:latest tests/

                    docker run --rm --network ${NETWORK} --shm-size=1g \
                        --user "$(id -u):$(id -g)" -e HOME=/tmp \
                        -e BASE_URL=http://${APP_NAME}:3000 \
                        -v "$WORKSPACE/reports:/reports" \
                        ${TEST_IMAGE}:latest
                '''
            }
        }
    }

    // Stage 5: runs after every build, successful or failed
    post {
        always {
            junit allowEmptyResults: true, testResults: 'reports/report.xml'
            archiveArtifacts artifacts: 'reports/*.xml', allowEmptyArchive: true

            emailext(
                to: "${env.EMAIL_TO}",
                subject: "Notes CI/CD: ${currentBuild.currentResult} - build #${env.BUILD_NUMBER}",
                body: """Hello,

The CI/CD pipeline has finished.

Job Name     : ${env.JOB_NAME}
Build Number : ${env.BUILD_NUMBER}
Status       : ${currentBuild.currentResult}
Build URL    : ${env.BUILD_URL}

The Selenium test report (report.xml, JUnit format) is attached.

Regards,
Jenkins
""",
                attachmentsPattern: 'reports/report.xml'
            )

            sh 'docker image rm ${APP_IMAGE}-build:${BUILD_NUMBER} 2>/dev/null || true'
        }
    }
}
