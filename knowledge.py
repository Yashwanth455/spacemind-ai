
import re

PLANET_SOURCE = "https://science.nasa.gov/solar-system/planets/"

KNOWLEDGE = [

    (
        ["mercury"],
        "Mercury is the closest planet to the Sun. "
        "It is the fastest-orbiting planet, with a year "
        "lasting about 88 Earth days. It has a thin exosphere.",
        "https://science.nasa.gov/mercury/facts/"
    ),

    (
        ["venus"],
        "Venus is the hottest planet in the solar system "
        "because of its thick atmosphere and greenhouse effect.",
        PLANET_SOURCE
    ),

    (
        ["earth"],
        "Earth is the third planet from the Sun and the "
        "only planet currently known to support life.",
        PLANET_SOURCE
    ),

    (
        ["mars", "red planet"],
        "Mars is a rocky planet with a thin atmosphere. "
        "Geological evidence indicates that liquid water "
        "existed on its surface in the distant past.",
        "https://science.nasa.gov/mars/facts/"
    ),

    (
        ["jupiter"],
        "Jupiter is the largest planet in the solar system. "
        "It is a gas giant primarily composed of hydrogen "
        "and helium.",
        PLANET_SOURCE
    ),

    (
        ["saturn", "saturn's rings"],
        "Saturn is the second-largest planet. "
        "Its rings contain numerous pieces of ice and rock. "
        "Its year lasts roughly 29 Earth years. "
        "Titan is Saturn's largest moon.",
        "https://science.nasa.gov/saturn/facts/"
    ),

    (
        ["uranus"],
        "Uranus is an ice giant with an extreme axial tilt "
        "that makes it appear to rotate on its side.",
        PLANET_SOURCE
    ),

    (
        ["neptune"],
        "Neptune is the eighth planet from the Sun. "
        "It is an ice giant with strong atmospheric winds.",
        PLANET_SOURCE
    ),

    (
        ["solar system", "eight planets"],
        "The eight planets in order from the Sun are Mercury, "
        "Venus, Earth, Mars, Jupiter, Saturn, Uranus and Neptune. "
        "Pluto is classified as a dwarf planet.",
        PLANET_SOURCE
    ),

    (
        ["black hole", "black holes", "event horizon"],
        "A black hole has an event horizon beyond which "
        "nothing can escape to the distant outside universe, "
        "including light. Its deepest interior remains "
        "an unresolved subject in physics.",
        "https://science.nasa.gov/universe/black-holes/"
    ),

    (
        ["galaxy", "galaxies", "milky way", "andromeda"],
        "Galaxies contain stars, gas, dust and dark matter "
        "held together by gravity. The solar system is located "
        "in the Milky Way galaxy.",
        "https://science.nasa.gov/universe/galaxies/"
    ),

    (
        ["europa"],
        "Europa is a moon of Jupiter. Scientific evidence "
        "supports the existence of a salty liquid-water "
        "ocean beneath its icy crust.",
        "https://science.nasa.gov/mission/europa-clipper/why-europa-evidence-for-an-ocean/"
    )

]


def retrieve_knowledge(question):

    question = question.lower()

    matches = []

    for keywords, fact, source in KNOWLEDGE:

        for keyword in keywords:

            pattern = r"\b" + re.escape(keyword) + r"\b"

            if re.search(pattern, question):

                matches.append((fact, source))
                break

    facts = "\n".join(
        fact for fact, source in matches
    )

    sources = list(dict.fromkeys(
        source for fact, source in matches
    ))

    return facts, sources
