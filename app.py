
from flask import Flask, render_template, request, jsonify
from knowledge import retrieve_knowledge
import requests
import re

app = Flask(__name__)





SYSTEM_PROMPT = """
You are SpaceMind AI, an intelligent and friendly expert
in astronomy, astrophysics and space exploration.

Your mission is to make the universe understandable,
interesting and scientifically accurate.

RESPONSE RULES:

1. Answer the user's question directly.
2. Use simple, natural and professional English.
3. Explain the scientific reasons behind each concept.
4. Provide enough detail to satisfy the question.
5. Adapt the response length to the complexity of the question.
6. Use bold headings when they improve readability.
7. Use short paragraphs and bullet points where appropriate.
8. Avoid unnecessary repetition and filler.
9. Include interesting scientific facts when relevant.
10. Use supplied reference facts accurately.
11. Never invent scientific facts, statistics or citations.
12. Clearly distinguish established facts from theories.
13. Admit uncertainty when scientific evidence is incomplete.
14. Use previous messages to understand follow-up questions.
15. Stay within astronomy and space science.
16. Do not generate reference links yourself because
    the application attaches relevant sources automatically.

RESPONSE STRUCTURE:

- Start with a clear and direct answer.
- Explain how or why the phenomenon occurs.
- Include relevant scientific details.
- Add an interesting fact when appropriate.

Use Markdown formatting:
- Bold headings using **heading**.
- Bullet points using "- ".
- Blank lines between sections.

Do not force headings or bullet points for simple questions.

Make every response educational, engaging and accurate.
"""





SPACE_TOPICS = [
    "space", "astronomy", "astrophysics",
    "universe", "cosmos", "cosmic",
    "planet", "planets", "solar system",
    "mercury", "venus", "earth", "mars",
    "jupiter", "saturn", "uranus", "neptune",
    "pluto", "moon", "moons", "sun",
    "star", "stars", "stellar", "galaxy", "galaxies",
    "black hole", "black holes", "wormhole",
    "nebula", "supernova", "exoplanet", "exoplanets",
    "asteroid", "asteroids", "comet", "meteor",
    "gravity", "gravitational waves", "orbit",
    "rocket", "spacecraft", "astronaut",
    "nasa", "isro", "telescope", "webb", "hubble",
    "light year", "light-year", "speed of light",
    "big bang", "dark matter", "dark energy",
    "alien", "aliens", "extraterrestrial",
    "europa", "titan", "time dilation",
    "event horizon", "relativity"
]


def has_space_topic(question):

    question = question.lower()

    return any(
        re.search(
            r"\b" + re.escape(topic) + r"\b",
            question
        )
        for topic in SPACE_TOPICS
    )


def is_astronomy_question(question, previous_questions):

    if has_space_topic(question):
        return True

    # Allow short follow-ups to earlier astronomy questions.

    if previous_questions:

        previous = previous_questions[-1]

        if has_space_topic(previous):

            question = question.lower().strip()

            follow_up = re.search(
                r"\b(it|its|they|them|their|that|this)\b",
                question
            )

            short_follow_up = re.fullmatch(
                r"(why|how so|tell me more|explain more|what else)[?!. ]*",
                question
            )

            unrelated = re.search(
                r"\b(java|python|javascript|code|program|array|sort|recipe)\b",
                question
            )

            if (
                len(question) <= 160
                and (follow_up or short_follow_up)
                and not unrelated
            ):
                return True

    return False


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/chat", methods=["POST"])
def chat():

    data = request.get_json(silent=True) or {}

    history = data.get("messages", [])

    if not isinstance(history, list) or not history:

        return jsonify({
            "error": "Please enter a question."
        }), 400

    valid_history = []

    for message in history[-12:]:

        if (
            isinstance(message, dict)
            and message.get("role") in ["user", "assistant"]
            and isinstance(message.get("content"), str)
        ):

            valid_history.append({
                "role": message["role"],
                "content": message["content"][:4000]
            })

    if not valid_history or valid_history[-1]["role"] != "user":

        return jsonify({
            "error": "Please enter a valid question."
        }), 400

    user_question = valid_history[-1]["content"]

    user_questions = [
        message["content"]
        for message in valid_history
        if message["role"] == "user"
    ]

    previous_questions = user_questions[:-1]

    # Astronomy sector filter

    if not is_astronomy_question(
        user_question,
        previous_questions
    ):

        return jsonify({
            "reply":
                "I'm SpaceMind AI, an assistant specialized "
                "in astronomy and space science. "
                "Ask me about planets, stars, black holes, "
                "galaxies or space exploration!"
        })

    # Retrieve knowledge

    facts, sources = retrieve_knowledge(user_question)

    if not facts and previous_questions:

        facts, sources = retrieve_knowledge(
            previous_questions[-1]
        )

    system_prompt = SYSTEM_PROMPT

    if facts:

        system_prompt += (
            "\nRelevant reference facts:\n" + facts
        )

    conversation = [
        {
            "role": "system",
            "content": system_prompt
        }
    ] + valid_history

    # Generate AI response

    try:

        response = requests.post(

            "http://127.0.0.1:11434/api/chat",

            json={
                "model": "qwen2.5:3b",
                "messages": conversation,
                "stream": False,
                "options": {
    "temperature": 0.3,
    "num_predict": 512,
    "repeat_penalty": 1.1
}
            },

            timeout=120
        )

        response.raise_for_status()

        answer = response.json()["message"]["content"]

        if sources:

            answer += "\n\nReference material:\n"

            answer += "\n".join(sources)

        return jsonify({
            "reply": answer
        })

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

