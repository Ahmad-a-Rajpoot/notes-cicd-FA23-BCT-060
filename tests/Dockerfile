FROM python:3.12-slim
RUN apt-get update \
    && apt-get install -y --no-install-recommends chromium chromium-driver \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /tests
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY conftest.py test_notes.py ./
CMD ["pytest", "-v", "-p", "no:cacheprovider", "--junitxml=/reports/report.xml"]
