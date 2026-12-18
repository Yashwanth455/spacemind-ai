
import requests

url = "http://localhost:11434/api/generate"

data = {
    "model": "qwen2.5:1.5b",
    "prompt": "Explain Saturn in simple words.",
    "stream": False
}

response = requests.post(url, json=data, timeout=120)
response.raise_for_status()

print(response.json()["response"])
