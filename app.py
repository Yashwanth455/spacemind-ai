
from flask import Flask, render_template, request, jsonify
import requests

app = Flask(__name__)

SYSTEM_PROMPT = """
You are SpaceMind AI, an educational astronomy assistant.

Your expertise includes:
- Planets and moons
- Stars and galaxies
- Black holes and astrophysics
- Space exploration
- The solar system

Provide clear, concise, age-appropriate scientific explanations.
Do not invent scientific facts or sources.
If you are uncertain, acknowledge it.
Distinguish scientific facts from hypothetical scenarios.
Politely redirect unrelated questions toward astronomy.
"""


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/chat", methods=["POST"])
def chat():

    data = request.get_json(silent=True) or {}
    history = data.get("messages", [])

    if not isinstance(history, list) or not history:
        return jsonify({"error": "Please enter a question."}), 400

    conversation = [
        {
            "role": "system",
            "content": SYSTEM_PROMPT
        }
    ]

    for message in history[-12:]:
        if (
            isinstance(message, dict)
            and message.get("role") in ["user", "assistant"]
            and isinstance(message.get("content"), str)
        ):
            conversation.append({
                "role": message["role"],
                "content": message["content"][:4000]
            })

    try:

        response = requests.post(
            "http://127.0.0.1:11434/api/chat",
            json={
                "model": "qwen2.5:1.5b",
                "messages": conversation,
                "stream": False,
                "options": {
                    "temperature": 0.3,
                    "num_predict": 300
                }
            },
            timeout=120
        )

        response.raise_for_status()

        answer = response.json()["message"]["content"]

        return jsonify({"reply": answer})

    except requests.exceptions.Timeout:

        return jsonify({
            "error": "AI response timed out. Please try again."
        }), 504

    except requests.exceptions.RequestException:

        return jsonify({
            "error": "Unable to connect to Ollama."
        }), 503


if __name__ == "__main__":
    app.run(debug=True, port=5001)
