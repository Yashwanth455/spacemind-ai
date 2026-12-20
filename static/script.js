
const chatForm = document.getElementById("chatForm");
const userInput = document.getElementById("userInput");
const messages = document.getElementById("messages");
const welcome = document.getElementById("welcome");
const chatArea = document.getElementById("chatArea");
const newChat = document.getElementById("newChat");
const sidebar = document.getElementById("sidebar");
const menuToggle = document.getElementById("menuToggle");
const sendBtn = document.getElementById("sendBtn");

let conversation = [];
let isGenerating = false;


// Animated stars

const starsContainer = document.querySelector(".stars");

for (let i = 0; i < 150; i++) {

    const star = document.createElement("div");

    star.className = "star";

    const size = Math.random() * 2 + 1;

    star.style.width = size + "px";
    star.style.height = size + "px";

    star.style.left = Math.random() * 100 + "%";
    star.style.top = Math.random() * 100 + "%";

    star.style.animationDelay =
        Math.random() * 5 + "s";

    starsContainer.appendChild(star);
}

    
// Display chat messages

function renderInline(text, container) {

    const pattern = /(\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\)|https?:\/\/[^\s<]+)/g;

    const parts = text.split(pattern);

    parts.forEach(part => {

        const link = part.match(
            /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/
        );

        if (part.startsWith("**") && part.endsWith("**")) {

            const strong = document.createElement("strong");
            strong.textContent = part.slice(2, -2);
            container.appendChild(strong);

        } else if (link || /^https?:\/\//.test(part)) {

            const anchor = document.createElement("a");

            anchor.href = link ? link[2] : part;
            anchor.textContent = link ? link[1] : part;
            anchor.target = "_blank";
            anchor.rel = "noopener noreferrer";

            container.appendChild(anchor);

        } else {

            container.appendChild(
                document.createTextNode(part)
            );
        }
    });
}


function renderMarkdown(text, container) {

    container.replaceChildren();

    const lines = text.split(/\r?\n/);

    let list = null;

    lines.forEach(line => {

        line = line.trim();

        if (!line) {
            list = null;
            return;
        }

        const bullet = line.match(/^[-*]\s+(.+)/);
        const numbered = line.match(/^\d+\.\s+(.+)/);

        if (bullet || numbered) {

            const tag = numbered ? "ol" : "ul";

            if (!list || list.tagName.toLowerCase() !== tag) {

                list = document.createElement(tag);
                container.appendChild(list);
            }

            const item = document.createElement("li");

            renderInline(
                (bullet || numbered)[1],
                item
            );

            list.appendChild(item);
            return;
        }

        list = null;

        const heading = line.match(/^#{1,6}\s+(.+)/);

        if (heading || /^\*\*[^*]+\*\*$/.test(line)) {

            const title = document.createElement("h3");

            renderInline(
                heading ? heading[1] : line,
                title
            );

            container.appendChild(title);

        } else {

            const paragraph = document.createElement("p");

            renderInline(line, paragraph);

            container.appendChild(paragraph);
        }
    });
}


function addMessage(text, sender) {

    const message = document.createElement("div");

    message.classList.add(
        "message",
        sender === "user"
            ? "user-message"
            : "ai-message"
    );

    if (sender === "ai") {

        const name = document.createElement("div");

        name.className = "message-name";
        name.textContent = "\u2726 SpaceMind AI";

        message.appendChild(name);
    }

    const content = document.createElement("div");

    if (sender === "ai") {

        content.className = "markdown-content";
        renderMarkdown(text, content);

    } else {

        content.textContent = text;
    }

    message.appendChild(content);
    messages.appendChild(message);

    chatArea.scrollTop = chatArea.scrollHeight;

    return message;
}


async function typeMessage(text) {

    const message = addMessage("", "ai");
    const content = message.lastElementChild;

    renderMarkdown(text, content);

    const walker = document.createTreeWalker(
        content,
        NodeFilter.SHOW_TEXT
    );

    const nodes = [];

    while (walker.nextNode()) {

        nodes.push({
            node: walker.currentNode,
            text: walker.currentNode.textContent
        });
    }

    nodes.forEach(item => {
        item.node.textContent = "";
    });

    content.classList.add("typing-cursor");

    try {

        for (const item of nodes) {

            const characters = Array.from(item.text);

            for (let i = 0; i < characters.length; i += 3) {

                item.node.textContent += characters
                    .slice(i, i + 3)
                    .join("");

                chatArea.scrollTop = chatArea.scrollHeight;

                await new Promise(resolve =>
                    setTimeout(resolve, 15)
                );
            }
        }

    } finally {

        content.classList.remove("typing-cursor");
    }

    return message;
}



// Send message to Flask backend

async function sendMessage(text) {

    text = text.trim();

    if (!text || isGenerating) return;

    isGenerating = true;

    welcome.style.display = "none";

    addMessage(text, "user");

    conversation.push({
        role: "user",
        content: text
    });
    saveCurrentChat();

    userInput.value = "";

    sendBtn.disabled = true;
    newChat.disabled = true;

    const loading = addMessage(
        "Exploring the cosmos...",
        "ai"
    );

    try {

        const response = await fetch("/chat", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                messages: conversation
            })
        });

        const data = await response.json();

        if (!response.ok) {

            throw new Error(
                data.error || "Something went wrong."
            );
        }

        if (typeof data.reply !== "string" || !data.reply.trim()) {
            throw new Error("The AI returned an empty answer.");
        }

        loading.remove();

      await typeMessage(data.reply);

                conversation.push({
            role: "assistant",
            content: data.reply
        });
        saveCurrentChat();
    } catch (error) {

        loading.remove();

        conversation.pop();

        addMessage(error.message, "ai");

    } finally {

        isGenerating = false;

        sendBtn.disabled = false;
        newChat.disabled = false;

        userInput.focus();
    }
}


// Handle chat submission

chatForm.addEventListener("submit", function(event) {

    event.preventDefault();

    sendMessage(userInput.value);
});


// Suggested questions

document.querySelectorAll(".suggestion").forEach(button => {

    button.addEventListener("click", function() {

        const question = button.textContent
            .trim()
            .replace(/^[✦◎✧◇]\s*/, "");

        sendMessage(question);
    });
});


// New chat

newChat.addEventListener("click", function() {

    if (isGenerating) return;

    conversation = [];

    messages.replaceChildren();

    welcome.style.display = "block";

    userInput.value = "";

    userInput.focus();
});


// Sidebar toggle

if (window.innerWidth <= 700) {

    sidebar.classList.add("hidden");
}

function updateSidebarState() {

    menuToggle.setAttribute(
        "aria-expanded",
        String(!sidebar.classList.contains("hidden"))
    );
}

updateSidebarState();

menuToggle.addEventListener("click", function() {

    sidebar.classList.toggle("hidden");

    updateSidebarState();
});

// Planet Explorer

const planets = [
    ["Mercury", "#a5a2a0", "4,879", "88 days", "3.7",
        "The closest planet to the Sun."],

    ["Venus", "#dcb16c", "12,104", "225 days", "8.9",
        "The hottest planet in our solar system."],

    ["Earth", "#398fce", "12,756", "365 days", "9.8",
        "The only planet known to support life."],

    ["Mars", "#c96b42", "6,792", "687 days", "3.7",
        "The red planet, with evidence of ancient water."],

    ["Jupiter", "#c5a184", "142,984", "11.86 years", "23.1",
        "The largest planet in our solar system."],

    ["Saturn", "#d8c49a", "120,536", "29.4 years", "9.0",
        "Famous for its spectacular ring system."],

    ["Uranus", "#86ceda", "51,118", "84 years", "8.7",
        "An ice giant that rotates on its side."],

    ["Neptune", "#496cc7", "49,528", "164 years", "11.0",
        "A distant ice giant with powerful winds."]
];

const assistantNav = document.getElementById("assistantNav");
const planetNav = document.getElementById("planetNav");
const inputSection = document.querySelector(".input-section");

const explorer = document.createElement("section");

explorer.className = "planet-explorer";
explorer.hidden = true;

explorer.innerHTML = `
    <h1>Discover Our Solar System</h1>

    <p class="explorer-subtitle">
        Explore the eight extraordinary planets.
    </p>

    <div class="planet-grid"></div>

    <a class="planet-source"
       href="https://nssdc.gsfc.nasa.gov/planetary/factsheet/"
       target="_blank" rel="noopener noreferrer">
       Planetary data: NASA Planetary Fact Sheet
    </a>
`;

chatArea.after(explorer);

const planetGrid = explorer.querySelector(".planet-grid");

planets.forEach(planet => {

    const card = document.createElement("article");

    card.className = "planet-card";

    card.innerHTML = `
        
<img class="planet-photo"
     src="/static/images/planets/${planet[0].toLowerCase()}.jpg"
     alt="${planet[0]}"
     loading="lazy">

<a class="planet-image-credit"
   href="${planet[0] === 'Saturn'
       ? 'https://esahubble.org/images/heic1814b/'
       : planet[0] === 'Jupiter'
       ? 'https://science.nasa.gov/photojournal/jupiter-marble/'
       : 'https://science.nasa.gov/solar-system/planets/'}"
   target="_blank"
   rel="noopener noreferrer">

   ${planet[0] === 'Jupiter'
       ? 'NASA/JPL-Caltech/SwRI/MSSS · Kevin M. Gill (CC-BY)'
       : planet[0] === 'Saturn'
       ? 'NASA, ESA, A. Simon, OPAL Team, J. DePasquale'
       : 'NASA · Image source and credits'}

</a>


        <h2>${planet[0]}</h2>

        <p>${planet[5]}</p>

        <div class="planet-data">
            <div>Diameter: ${planet[2]} km</div>
            <div>Orbit: ${planet[3]}</div>
            <div>Gravity: ${planet[4]} m/s²</div>
        </div>

        <button class="ask-planet">
            ✦ Ask AI about ${planet[0]}
        </button>
    `;

    card.querySelector(".ask-planet")
        .addEventListener("click", () => {

            showAssistant();

            if (!isGenerating) {
                sendMessage(
                    "Tell me interesting scientific facts about " +
                    planet[0]
                );
            }
        });

    planetGrid.appendChild(card);
});

function showAssistant() {

    explorer.hidden = true;
    chatArea.style.display = "flex";
    inputSection.style.display = "";

    assistantNav.classList.add("active");
    planetNav.classList.remove("active");

    if (window.innerWidth <= 700) {
        sidebar.classList.add("hidden");
        menuToggle.setAttribute("aria-expanded", "false");
    }
}

function showPlanets() {

    explorer.hidden = false;
    chatArea.style.display = "none";
    inputSection.style.display = "none";

    assistantNav.classList.remove("active");
    planetNav.classList.add("active");

    if (window.innerWidth <= 700) {
        sidebar.classList.add("hidden");
        menuToggle.setAttribute("aria-expanded", "false");
    }
}

assistantNav.addEventListener("click", showAssistant);

planetNav.addEventListener("click", showPlanets);

newChat.addEventListener("click", showAssistant);

// Mission Simulator

const missionNav = document.getElementById("missionNav");

const missionPage = document.createElement("section");

missionPage.className = "planet-explorer";
missionPage.hidden = true;

explorer.after(missionPage);

const missions = [

    {
        name: "Mysteries of Mars",
        color: "#c96b42",
        description: "Investigate the history of water on Mars.",
        story: "Your fictional research team has discovered geological formations on Mars. Choose a research objective.",
        choices: [
            ["Study ancient river channels",
             "The channel formations provide evidence that water once flowed across the Martian surface."],

            ["Analyze mineral samples",
             "Some Martian minerals provide clues to past interactions between rocks and liquid water."]
        ],
        source: "https://science.nasa.gov/mars/facts/"
    },

    {
        name: "Europa's Hidden Ocean",
        color: "#87c5dd",
        description: "Study Jupiter's mysterious icy moon.",
        story: "Your fictional research team is reviewing observations of Europa. Which evidence will you investigate?",
        choices: [
            ["Study the icy surface",
             "Europa's surface consists mainly of water ice, with fractures that offer clues about its geology."],

            ["Analyze magnetic observations",
             "Magnetic measurements support the possibility of a salty ocean beneath Europa's icy crust."]
        ],
        source: "https://science.nasa.gov/mission/europa-clipper/why-europa-evidence-for-an-ocean/"
    },

    {
        name: "Secrets of Saturn",
        color: "#d8c49a",
        description: "Investigate Saturn's magnificent rings.",
        story: "Your fictional research team is studying Saturn's ring system. Select your investigation.",
        choices: [
            ["Study ring particles",
             "Saturn's rings consist mostly of particles of water ice."],

            ["Study moon-ring interactions",
             "The gravitational influence of Saturn's moons helps shape its ring system."]
        ],
        source: "https://science.nasa.gov/saturn/facts/"
    }

];


// Display missions

function showMissions() {

    chatArea.style.display = "none";
    inputSection.style.display = "none";
    explorer.hidden = true;
    missionPage.hidden = false;

    assistantNav.classList.remove("active");
    planetNav.classList.remove("active");
    missionNav.classList.add("active");

    if (window.innerWidth <= 700) {
        sidebar.classList.add("hidden");
        menuToggle.setAttribute("aria-expanded", "false");
    }

    missionPage.innerHTML = `
        <h1>Mission Control</h1>

        <p class="explorer-subtitle">
            Select a fictional educational space mission.
        </p>

        <div class="planet-grid" id="missionGrid"></div>
    `;

    const grid = missionPage.querySelector("#missionGrid");

    missions.forEach((mission, index) => {

        const card = document.createElement("article");

        card.className = "planet-card";

        card.innerHTML = `
           ${missionArtwork(mission)}

            <h2>${mission.name}</h2>

            <p>${mission.description}</p>

            <button class="ask-planet">
                Launch Mission
            </button>
        `;

        card.querySelector("button").onclick = () => {
            launchMission(index);
        };

        grid.appendChild(card);
    });
}


// Launch a selected mission

function launchMission(index) {

    const mission = missions[index];

    missionPage.innerHTML = `
        <button class="mission-back">
            ← All missions
        </button>

        <p class="eyebrow">FICTIONAL RESEARCH MISSION</p>

        <h1>${mission.name}</h1>
        ${missionArtwork(mission, true)}

        <div class="mission-panel">
            ${mission.story}
        </div>

        <h3>Choose your research objective</h3>

        <div id="missionChoices"></div>
    `;

    missionPage.querySelector(".mission-back").onclick =
        showMissions;

    const choices = missionPage.querySelector("#missionChoices");

    mission.choices.forEach((choice, choiceIndex) => {

        const button = document.createElement("button");

        button.className = "mission-option";
        button.textContent = choice[0];

        button.onclick = () => {
            completeMission(index, choiceIndex);
        };

        choices.appendChild(button);
    });
}


// Complete mission

function completeMission(index, choiceIndex) {

    const mission = missions[index];
    const choice = mission.choices[choiceIndex];

    missionPage.innerHTML = `
        <p class="eyebrow">RESEARCH COMPLETE</p>

        <h1>Mission Accomplished!</h1>

        <div class="mission-panel">

            <h2>${mission.name}</h2>

            <p>${choice[1]}</p>

            <a class="planet-source"
               href="${mission.source}"
               target="_blank"
               rel="noopener noreferrer">
                Learn more at NASA
            </a>

        </div>

        <button class="mission-option" id="missionAI">
            ✦ Explain this discovery with AI
        </button>

        <button class="mission-option" id="anotherMission">
            Explore another mission
        </button>
    `;

    missionPage.querySelector("#anotherMission").onclick =
        showMissions;

    missionPage.querySelector("#missionAI").onclick = () => {

        hideMissions();
        showAssistant();

        const question =
            "Explain the astronomy behind this research finding: " +
            choice[1];

        if (isGenerating) {
            userInput.value = question;
        } else {
            sendMessage(question);
        }
    };
}


// Navigation

function hideMissions() {

    missionPage.hidden = true;
    missionNav.classList.remove("active");
}

missionNav.addEventListener("click", showMissions);

assistantNav.addEventListener("click", hideMissions);

planetNav.addEventListener("click", hideMissions);

newChat.addEventListener("click", hideMissions);

// SPACE QUIZ

const quizNav = document.getElementById("quizNav");

const quizPage = document.createElement("section");

quizPage.className = "planet-explorer";
quizPage.hidden = true;

missionPage.after(quizPage);


// Question bank

const quizBank = {

    easy: [
        ["Which planet is known as the Red Planet?",
         ["Earth", "Mars", "Venus", "Jupiter"],
         1, "Iron oxides give Mars its reddish appearance."],

        ["Which is the largest planet?",
         ["Saturn", "Earth", "Jupiter", "Neptune"],
         2, "Jupiter is the largest planet in our solar system."],

        ["Which planet is closest to the Sun?",
         ["Mercury", "Venus", "Earth", "Mars"],
         0, "Mercury completes an orbit in about 88 Earth days."],

        ["What is Earth's natural satellite?",
         ["Titan", "Europa", "Phobos", "Moon"],
         3, "The Moon is Earth's natural satellite."],

        ["Which star is closest to Earth?",
         ["Sirius", "Sun", "Vega", "Polaris"],
         1, "The Sun is the closest star to Earth."]
    ],

    medium: [
        ["Which planet is the hottest?",
         ["Mercury", "Mars", "Venus", "Jupiter"],
         2, "Venus has a strong greenhouse effect."],

        ["Which galaxy contains our solar system?",
         ["Andromeda", "Milky Way", "Whirlpool", "Sombrero"],
         1, "Our solar system belongs to the Milky Way."],

        ["What powers the Sun?",
         ["Combustion", "Electricity", "Gravity alone",
          "Nuclear fusion"],
         3, "Nuclear fusion converts hydrogen into helium."],

        ["Europa is a moon of which planet?",
         ["Earth", "Jupiter", "Mars", "Neptune"],
         1, "Europa is one of Jupiter's major moons."],

        ["What does a light-year measure?",
         ["Time", "Temperature", "Distance", "Speed"],
         2, "A light-year is the distance light travels in a year."]
    ],

    hard: [
        ["What is a black hole's event horizon?",
         ["A solid surface", "A boundary beyond which escape is impossible",
          "A planet's orbit", "A type of star"],
         1, "Nothing can escape to the distant outside universe from within the event horizon."],

        ["What are gravitational waves?",
         ["Sound waves", "Ripples in spacetime",
          "Radio signals", "Solar winds"],
         1, "Gravitational waves are disturbances in spacetime."],

        ["What is an exoplanet?",
         ["A dead star", "A moon", "A planet outside our solar system",
          "An asteroid"],
         2, "Exoplanets orbit stars other than the Sun or exist beyond our solar system."],

        ["What is cosmological redshift associated with?",
         ["Cosmic expansion", "Planetary rings",
          "Nuclear fusion", "Solar eclipses"],
         0, "Cosmic expansion stretches the wavelengths of travelling light."],

        ["What is a supernova?",
         ["A new planet", "A galaxy", "A stellar explosion",
          "A lunar eclipse"],
         2, "A supernova is a powerful explosion of a star."]
    ]
};


let quizQuestions = [];
let questionIndex = 0;
let quizScore = 0;


// Difficulty selection

function showQuiz() {

    chatArea.style.display = "none";
    inputSection.style.display = "none";
    explorer.hidden = true;

    hideMissions();

    quizPage.hidden = false;

    assistantNav.classList.remove("active");
    planetNav.classList.remove("active");
    quizNav.classList.add("active");

    if (window.innerWidth <= 700) {
        sidebar.classList.add("hidden");
        menuToggle.setAttribute("aria-expanded", "false");
    }

    quizPage.innerHTML = `
        <h1>Space Knowledge Quiz</h1>

        <p class="explorer-subtitle">
            Choose your difficulty and test your knowledge.
        </p>

        <div class="planet-grid">

            <article class="planet-card">
                <h2>Easy</h2>
                <p>Beginner astronomy · 5 questions</p>
                <button class="ask-planet" data-level="easy">
                    Start Quiz
                </button>
            </article>

            <article class="planet-card">
                <h2>Medium</h2>
                <p>Cosmic knowledge · 5 questions</p>
                <button class="ask-planet" data-level="medium">
                    Start Quiz
                </button>
            </article>

            <article class="planet-card">
                <h2>Hard</h2>
                <p>Advanced space science · 5 questions</p>
                <button class="ask-planet" data-level="hard">
                    Start Quiz
                </button>
            </article>

        </div>
    `;

    quizPage.querySelectorAll("[data-level]").forEach(button => {

        button.onclick = () => {

            quizQuestions = quizBank[button.dataset.level];

            questionIndex = 0;
            quizScore = 0;

            displayQuestion();
        };
    });
}


// Display question

function displayQuestion() {

    if (questionIndex >= quizQuestions.length) {

        showQuizResult();
        return;
    }

    const question = quizQuestions[questionIndex];

    quizPage.innerHTML = `

        <div class="quiz-header">
            <span>
                Question ${questionIndex + 1}
                of ${quizQuestions.length}
            </span>

            <span>Score: ${quizScore}</span>
        </div>

        <div class="quiz-progress">
            <div style="width:
                ${(questionIndex + 1) / quizQuestions.length * 100}%">
            </div>
        </div>

        <div class="mission-panel">

            <h2>${question[0]}</h2>

            <div id="quizOptions"></div>

            <div id="quizFeedback"></div>

        </div>
    `;

    const options = quizPage.querySelector("#quizOptions");

    question[1].forEach((option, index) => {

        const button = document.createElement("button");

        button.className = "mission-option";

        button.textContent =
            String.fromCharCode(65 + index) + ". " + option;

        button.onclick = () => {

            const correct = index === question[2];

            if (correct) quizScore++;

            options.querySelectorAll("button").forEach((btn, i) => {

                btn.disabled = true;

                if (i === question[2]) {
                    btn.classList.add("correct-answer");
                }
            });

            if (!correct) {
                button.classList.add("wrong-answer");
            }

            quizPage.querySelector("#quizFeedback").innerHTML = `

                <div class="quiz-feedback">
                    <strong>
                        ${correct ? "Correct!" : "Incorrect!"}
                    </strong>

                    <p>${question[3]}</p>
                </div>

                <button class="ask-planet" id="nextQuestion">
                    Next Question →
                </button>
            `;

            quizPage.querySelector("#nextQuestion").onclick = () => {

                questionIndex++;
                displayQuestion();
            };
        };

        options.appendChild(button);
    });
}


// Display final score

function showQuizResult() {

    const percentage =
        Math.round(quizScore / quizQuestions.length * 100);

    quizPage.innerHTML = `

        <div class="quiz-result">

            <div class="quiz-trophy">☆</div>

            <h1>Quiz Completed!</h1>

            <h2>${quizScore} / ${quizQuestions.length}</h2>

            <p>Accuracy: ${percentage}%</p>

            <button class="ask-planet" id="retryQuiz">
                Try Another Quiz
            </button>

        </div>
    `;

    quizPage.querySelector("#retryQuiz").onclick = showQuiz;
}


// Navigation

function hideQuiz() {

    quizPage.hidden = true;
    quizNav.classList.remove("active");
}

quizNav.addEventListener("click", showQuiz);

assistantNav.addEventListener("click", hideQuiz);

planetNav.addEventListener("click", hideQuiz);

missionNav.addEventListener("click", hideQuiz);

newChat.addEventListener("click", hideQuiz);

// ASTRONOMY GALLERY

const galleryNav = document.getElementById("galleryNav");

const galleryPage = document.createElement("section");

galleryPage.className = "planet-explorer";
galleryPage.hidden = true;

quizPage.after(galleryPage);

const galleryImages = [

    {
        name: "Cosmic Cliffs",
        image: "cosmic-cliffs.jpg",
        description: "A star-forming region in the Carina Nebula.",
        credit: "NASA, ESA, CSA, STScI",
        source: "https://esawebb.org/images/weic2205a/"
    },

    {
        name: "Pillars of Creation",
        image: "pillars.jpg",
        description: "Dense clouds of gas and dust where stars are forming.",
        credit: "NASA, ESA, CSA, STScI; J. DePasquale, A. Koekemoer, A. Pagan (STScI)",
        source: "https://esawebb.org/images/weic2216e/"
    },

    {
        name: "Southern Ring Nebula",
        image: "southern-ring.jpg",
        description: "Layers of material released by an ageing star.",
        credit: "NASA, ESA, CSA, STScI, Webb ERO Production Team",
        source: "https://esawebb.org/images/weic2207b/"
    },

    {
        name: "Stephan's Quintet",
        image: "quintet.jpg",
        description: "A visual group of five galaxies.",
        credit: "NASA, ESA, CSA, STScI",
        source: "https://esawebb.org/images/weic2208a/"
    }

];


// Open gallery

function showGallery() {

    chatArea.style.display = "none";
    inputSection.style.display = "none";
    explorer.hidden = true;

    hideMissions();
    hideQuiz();

    galleryPage.hidden = false;

    assistantNav.classList.remove("active");
    planetNav.classList.remove("active");
    galleryNav.classList.add("active");

    if (window.innerWidth <= 700) {
        sidebar.classList.add("hidden");
        menuToggle.setAttribute("aria-expanded", "false");
    }

    galleryPage.innerHTML = `

        <h1>Astronomy Gallery</h1>

        <p class="explorer-subtitle">
            Witness the universe through the eyes of Webb.
        </p>

        <div class="gallery-grid" id="galleryGrid"></div>
    `;

    const grid = galleryPage.querySelector("#galleryGrid");

    galleryImages.forEach(item => {

        const card = document.createElement("article");

        card.className = "gallery-card";

        card.innerHTML = `

            <a href="/static/images/${item.image}"
               target="_blank"
               rel="noopener noreferrer">

                <img src="/static/images/${item.image}"
                     alt="${item.name}"
                     loading="lazy">

            </a>

            <div class="gallery-info">

                <h2>${item.name}</h2>

                <p>${item.description}</p>

                <small>Image credit: ${item.credit}</small>

                <a class="planet-source"
                   href="${item.source}"
                   target="_blank"
                   rel="noopener noreferrer">
                    Official image source
                </a>

                <button class="ask-planet">
                    ✦ Explain with AI
                </button>

            </div>
        `;

        const image = card.querySelector("img");

        image.onerror = () => {

            card.querySelector("a").href = item.source;

            image.alt =
                "Image unavailable. Visit the official source.";
        };

        card.querySelector("button").onclick = () => {

            hideGallery();
            showAssistant();

            const question =
                "Explain the astronomy behind " +
                item.name +
                ". Reference information: " +
                item.description;

            if (isGenerating) {
                userInput.value = question;
            } else {
                sendMessage(question);
            }
        };

        grid.appendChild(card);
    });
}


// Gallery navigation

function hideGallery() {

    galleryPage.hidden = true;

    galleryNav.classList.remove("active");
}

galleryNav.addEventListener("click", showGallery);

assistantNav.addEventListener("click", hideGallery);

planetNav.addEventListener("click", hideGallery);

missionNav.addEventListener("click", hideGallery);

quizNav.addEventListener("click", hideGallery);

newChat.addEventListener("click", hideGallery);


// CHAT HISTORY

const historyNav = document.getElementById("historyNav");

const historyPage = document.createElement("section");

historyPage.className = "planet-explorer";
historyPage.hidden = true;

galleryPage.after(historyPage);

const HISTORY_KEY = "spacemind_chat_history";

function generateChatId() {
    return Date.now().toString() +
        Math.random().toString(36).slice(2);
}

let currentChatId = generateChatId();

let savedChats = [];

let storageAvailable = true;

try {

    const stored = JSON.parse(
        localStorage.getItem(HISTORY_KEY) || "[]"
    );

    if (Array.isArray(stored)) {
        savedChats = stored.filter(
            chat => chat &&
            typeof chat.id === "string" &&
            Array.isArray(chat.messages)
        );
    }

} catch (error) {

    storageAvailable = false;
}


// Save history to browser

function persistHistory() {

    try {

        localStorage.setItem(
            HISTORY_KEY,
            JSON.stringify(savedChats)
        );

        storageAvailable = true;

    } catch (error) {

        storageAvailable = false;
    }
}


// Save current conversation

function saveCurrentChat() {

    if (conversation.length === 0) return;

    const firstQuestion = conversation.find(
        message => message.role === "user"
    );

    const chat = {

        id: currentChatId,

        title: firstQuestion
            ? firstQuestion.content.substring(0, 60)
            : "Space Conversation",

        date: new Date().toISOString(),

        messages: conversation.slice(-50)
    };

    savedChats = savedChats.filter(
        item => item.id !== currentChatId
    );

    savedChats.unshift(chat);

    savedChats = savedChats.slice(0, 20);

    persistHistory();
}


// Display chat history

function showHistory() {

    if (isGenerating) {
        alert("Please wait for the current AI response.");
        return;
    }

    chatArea.style.display = "none";
    inputSection.style.display = "none";
    explorer.hidden = true;

    hideMissions();
    hideQuiz();
    hideGallery();

    historyPage.hidden = false;

    assistantNav.classList.remove("active");
    planetNav.classList.remove("active");
    historyNav.classList.add("active");

    if (window.innerWidth <= 700) {
        sidebar.classList.add("hidden");
        menuToggle.setAttribute("aria-expanded", "false");
    }

    historyPage.innerHTML = `

        <h1>Chat History</h1>

        <p class="explorer-subtitle">
            Revisit your previous cosmic conversations.
        </p>

        <p id="historyNotice"></p>

        <div id="historyList"></div>

    `;

    if (!storageAvailable) {

        historyPage.querySelector("#historyNotice")
            .textContent =
                "Browser storage is unavailable. Chats may not persist.";
    }

    const list = historyPage.querySelector("#historyList");

    if (savedChats.length === 0) {

        list.textContent = "No saved conversations yet.";

        return;
    }

    savedChats.forEach(chat => {

        const card = document.createElement("article");

        card.className = "history-card";

        const title = document.createElement("h3");

        title.textContent = chat.title;

        const date = document.createElement("p");

        date.textContent = new Date(chat.date)
            .toLocaleString();

        const open = document.createElement("button");

        open.className = "ask-planet";
        open.textContent = "Open Conversation";

        open.onclick = () => restoreChat(chat);

        card.append(title, date, open);

        list.appendChild(card);
    });

    const clearButton = document.createElement("button");

    clearButton.className = "clear-history";
    clearButton.textContent = "Clear All History";

    clearButton.onclick = () => {

        if (!confirm("Delete all saved conversations?")) {
            return;
        }

        savedChats = [];
        conversation = [];

        currentChatId = generateChatId();

        messages.replaceChildren();
        welcome.style.display = "block";

        persistHistory();
        showHistory();
    };

    historyPage.appendChild(clearButton);
}


// Restore conversation

function restoreChat(chat) {

    if (isGenerating) return;

    currentChatId = chat.id;

    conversation = chat.messages.filter(
        message =>
            message &&
            ["user", "assistant"].includes(message.role) &&
            typeof message.content === "string"
    );

    messages.replaceChildren();

    hideHistory();
    showAssistant();

    welcome.style.display =
        conversation.length ? "none" : "block";

    conversation.forEach(message => {

        addMessage(
            message.content,
            message.role === "user" ? "user" : "ai"
        );
    });
}


// History navigation

function hideHistory() {

    historyPage.hidden = true;

    historyNav.classList.remove("active");
}

historyNav.addEventListener("click", showHistory);

assistantNav.addEventListener("click", hideHistory);

planetNav.addEventListener("click", hideHistory);

missionNav.addEventListener("click", hideHistory);

quizNav.addEventListener("click", hideHistory);

galleryNav.addEventListener("click", hideHistory);

newChat.addEventListener("click", () => {

    currentChatId = generateChatId();

    hideHistory();
});

// MISSION IMAGE ASSETS

const missionImages = {

    "Mysteries of Mars": {
        file: "mars.jpg",
        credit: "NASA/JPL-Caltech",
        source: "https://science.nasa.gov/resource/mars-planet-globe/"
    },

    "Europa's Hidden Ocean": {
        file: "europa.jpg",
        credit: "NASA/JPL-Caltech/SETI Institute",
        source: "https://science.nasa.gov/resource/europas-stunning-surface/"
    },

    "Secrets of Saturn": {
        file: "saturn.jpg",
        credit: "NASA, ESA, A. Simon, OPAL Team, J. DePasquale",
        source: "https://esahubble.org/images/heic1814b/"
    }

};

function missionArtwork(mission, large = false) {

    const artwork = missionImages[mission.name];

    if (!artwork) return "";

    return `
        <figure class="mission-artwork
                       ${large ? "mission-artwork-large" : ""}">

            <img src="/static/images/planets/${artwork.file}"
                 alt="${mission.name}"
                 loading="lazy">

            <figcaption>

                <a href="${artwork.source}"
                   target="_blank"
                   rel="noopener noreferrer">

                    ${artwork.credit}

                </a>

            </figcaption>

        </figure>
    `;
}
