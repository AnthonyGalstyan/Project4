// Approximate building areas. F3 is the campus grid reference for Chaparral Hall.
const buildings = [
    {
        name: "Chaparral Hall",
        area: { north: 34.23873, south: 34.23777, west: -118.52731, east: -118.52660 }
    },
    {
        name: "University Library",
        area: { north: 34.24050, south: 34.23960, west: -118.53032, east: -118.52854 }
    },
    {
        name: "Sierra Hall",
        area: { north: 34.23890, south: 34.23785, west: -118.53216, east: -118.53097 }
    },
    {
        name: "Jacaranda Hall",
        area: { north: 34.24323, south: 34.24191, west: -118.52923, east: -118.52737 }
    },
    {
        name: "CSUN Campus Store",
        area: { north: 34.23656, south: 34.23541, west: -118.52864, east: -118.52715 }
    }
];

const startButton = document.querySelector("#start");
const roundLabel = document.querySelector("#round");
const question = document.querySelector("#prompt");
const instructions = document.querySelector("#instructions");
const historyList = document.querySelector("#history");
const scoreLabel = document.querySelector("#score");
const timeLabel = document.querySelector("#time");
const bestLabel = document.querySelector("#best strong");
const mapStatus = document.querySelector("#status");

let map;
let questions = [];
let highlights = [];
let current = 0;
let score = 0;
let startedAt;
let timer = null;
let best = null;

// Google calls this global function after the Maps JavaScript API loads.
function initMap() {
    map = new google.maps.Map(document.querySelector("#map"), {
        center: { lat: 34.2393, lng: -118.5294 },
        zoom: 16,
        disableDefaultUI: true,
        gestureHandling: "none",
        keyboardShortcuts: false,
        zoomControl: false,
        disableDoubleClickZoom: true,
        clickableIcons: false,
        draggableCursor: "crosshair",
        styles: [{ elementType: "labels", stylers: [{ visibility: "off" }] }]
    });

    // Fit every question on screen. Players cannot pan or zoom.
    const campus = new google.maps.LatLngBounds();
    for (const building of buildings) {
        campus.union(new google.maps.LatLngBounds(building.area));
    }
    function fitCampus() {
        map.fitBounds(campus, 24);
    }
    fitCampus();
    window.addEventListener("resize", fitCampus);

    map.addListener("dblclick", checkAnswer);
    google.maps.event.addListenerOnce(map, "idle", function () {
        if (startButton.textContent === "Loading map…") {
            mapStatus.hidden = true;
            startButton.textContent = "Start quiz";
            startButton.disabled = false;
        }
    });
    loadBest();
}

function mapError() {
    clearInterval(timer);
    timer = null;
    startButton.disabled = true;
    startButton.textContent = "Map unavailable";
    mapStatus.hidden = false;
    mapStatus.textContent = "Check the API key in index.html, your connection and the Chrome Console. Reload after fixing the issue.";
}

// Google invokes this callback if the key fails authentication.
window.gm_authFailure = mapError;

function startQuiz() {
    for (const rectangle of highlights) {
        rectangle.setMap(null);
    }
    highlights = [];
    historyList.replaceChildren();
    current = 0;
    score = 0;
    scoreLabel.textContent = "0 / 5";
    timeLabel.textContent = "00:00";
    startButton.hidden = true;

    // Draw each question once from a copy of the original list.
    const remaining = buildings.slice();
    questions = [];
    while (remaining.length > 0) {
        const index = Math.floor(Math.random() * remaining.length);
        questions.push(remaining.splice(index, 1)[0]);
    }

    showQuestion();
    startedAt = performance.now();
    timer = setInterval(function () {
        timeLabel.textContent = formatTime(performance.now() - startedAt);
    }, 200);
}

function showQuestion() {
    roundLabel.textContent = "Question " + (current + 1) + " of " + questions.length;
    question.textContent = questions[current].name;
    instructions.textContent = "Double-click this building on the map.";
}

function checkAnswer(event) {
    if (timer === null || !event.latLng) {
        return;
    }

    // The same bounds decide the answer and draw the correct location.
    const building = questions[current];
    const bounds = new google.maps.LatLngBounds(building.area);
    const correct = bounds.contains(event.latLng);
    const color = correct ? "#068348" : "#ce1737";
    if (correct) {
        score++;
    }

    highlights.push(new google.maps.Rectangle({
        map: map,
        bounds: bounds,
        strokeColor: color,
        strokeWeight: 2,
        fillColor: color,
        fillOpacity: 0.36,
        clickable: false
    }));

    const row = document.createElement("li");
    row.textContent = building.name;
    const result = document.createElement("strong");
    result.textContent = correct ? "Correct" : "Incorrect";
    result.className = correct ? "correct" : "incorrect";
    row.appendChild(result);
    historyList.appendChild(row);
    scoreLabel.textContent = score + " / " + questions.length;

    current++;
    if (current === questions.length) {
        finishQuiz();
    } else {
        showQuestion();
    }
}

function formatTime(milliseconds) {
    const seconds = Math.floor(milliseconds / 1000);
    const minutes = Math.floor(seconds / 60);
    return String(minutes).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");
}

function finishQuiz() {
    clearInterval(timer);
    timer = null;
    const elapsed = performance.now() - startedAt;
    timeLabel.textContent = formatTime(elapsed);
    roundLabel.textContent = "Quiz complete";
    question.textContent = score + " correct, " + (questions.length - score) + " incorrect";
    instructions.textContent = "Green shows correct answers. Red shows the buildings you missed.";
    startButton.textContent = "Play again";
    startButton.hidden = false;

    // Higher scores win. Use elapsed time to break ties.
    if (!best || score > best.score || (score === best.score && elapsed < best.elapsed)) {
        best = { score: score, elapsed: elapsed };
        showBest();
        try {
            localStorage.setItem("csunQuizBest", JSON.stringify(best));
        } catch {
            bestLabel.textContent += " (session only)";
        }
    }
}

function loadBest() {
    try {
        const saved = JSON.parse(localStorage.getItem("csunQuizBest"));
        if (saved && Number.isInteger(saved.score) && Number.isFinite(saved.elapsed)) {
            best = saved;
            showBest();
        }
    } catch {
        // The quiz can still run when browser storage is unavailable.
        best = null;
    }
}

function showBest() {
    bestLabel.textContent = best.score + "/5 in " + formatTime(best.elapsed);
}

startButton.addEventListener("click", startQuiz);
