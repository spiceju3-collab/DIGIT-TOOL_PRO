let ws;
let analyzing = false;
let digitHistory = [];
let analysisTimer = null;

// ================= LOGIN =================
function login() {
    const u = document.getElementById("username").value;
    const p = document.getElementById("password").value;

    if (u === "spice" && p === "spot@1234") {
        document.getElementById("loginBox").classList.add("hidden");
        document.getElementById("toolBox").classList.remove("hidden");
    } else {
        document.getElementById("loginMsg").textContent = "Wrong login";
    }
}

// ================= CONNECT =================
function connectWS() {
    const token = document.getElementById("token").value;
    const market = document.getElementById("market").value;

    ws = new WebSocket("wss://ws.derivws.com/websockets/v3?app_id=1089");

    ws.onopen = () => {
        document.getElementById("status").textContent = "Connected";
        document.getElementById("wifi").style.color = "lime";

        ws.send(JSON.stringify({ authorize: token }));
        ws.send(JSON.stringify({ ticks: market, subscribe: 1 }));
    };

    ws.onmessage = (msg) => {
        const data = JSON.parse(msg.data);

        if (!data.tick) return;

        const price = data.tick.quote;
        const digit = Number(price.toString().slice(-1));

        // ✅ ALWAYS UPDATE LIVE DATA
        document.getElementById("price").textContent = price;
        document.getElementById("digit").textContent = digit;

        // ✅ ONLY COLLECT DATA WHEN ANALYZING
        if (analyzing) {
            digitHistory.push(digit);

            if (digitHistory.length > 15) {
                digitHistory.shift();
            }
        }
    };

    ws.onclose = () => {
        document.getElementById("status").textContent = "Disconnected";
        document.getElementById("wifi").style.color = "red";
    };
}

// ================= ANALYSIS CONTROL =================
function startAnalysis() {
    analyzing = true;
    digitHistory = [];

    document.getElementById("prediction").textContent =
        "Scanning market quality (15s)...";

    analysisTimer = setTimeout(() => {
        analyzing = false;
        document.getElementById("prediction").textContent =
            "Market scan complete. Click Predict.";
    }, 15000);
}

function stopAnalysis() {
    analyzing = false;
    clearTimeout(analysisTimer);
    digitHistory = [];
    document.getElementById("prediction").textContent = "Stopped";
}

// ================= MARKET QUALITY CHECK =================
function marketIsGood(low, high, even, odd, total) {
    const dominant = Math.max(low, high, even, odd);
    const dominancePercent = (dominant / total) * 100;
    return dominancePercent >= 65;
}

// ================= PREDICTION =================
function predict() {
    if (digitHistory.length < 12) {
        document.getElementById("prediction").textContent =
            "🟥 NOT ENOUGH DATA — WAIT";
        return;
    }

    let low = 0, high = 0, even = 0, odd = 0;

    digitHistory.forEach(d => {
        if (d <= 4) low++;
        if (d >= 5) high++;
        if (d % 2 === 0) even++;
        else odd++;
    });

    const total = digitHistory.length;

    // MARKET FILTER
    if (!marketIsGood(low, high, even, odd, total)) {
        document.getElementById("prediction").textContent =
            "🟥 MARKET NOT GOOD — WAIT";
        return;
    }

    const strategy = document.getElementById("strategy").value;
    let result = "";
    let confidence = 0;

    if (strategy === "over_under") {
        if (low > high) {
            confidence = Math.round((low / total) * 100);
            result = `🟩 OVER 4\nConfidence: ${confidence}%\nRuns: 4–8`;
        } else {
            confidence = Math.round((high / total) * 100);
            result = `🟩 UNDER 6\nConfidence: ${confidence}%\nRuns: 4–8`;
        }
    }

    if (strategy === "even_odd") {
        if (even > odd) {
            confidence = Math.round((even / total) * 100);
            result = `🟩 EVEN\nConfidence: ${confidence}%\nRuns: 4–8`;
        } else {
            confidence = Math.round((odd / total) * 100);
            result = `🟩 ODD\nConfidence: ${confidence}%\nRuns: 4–8`;
        }
    }

    if (strategy === "matches") {
        const freq = {};
        digitHistory.forEach(d => freq[d] = (freq[d] || 0) + 1);

        let bestDigit = null;
        let max = 0;

        for (let d in freq) {
            if (freq[d] > max) {
                max = freq[d];
                bestDigit = d;
            }
        }

        confidence = Math.round((max / total) * 100);
        result = `🟩 MATCH ${bestDigit}\nConfidence: ${confidence}%\nRuns: 4–8`;
    }

    if (strategy === "rise_fall") {
        confidence = Math.round(
            (Math.abs(low - high) / total) * 100
        );
        result = `🟩 RISE/FALL BIAS\nConfidence: ${confidence}%\nRuns: 4–8`;
    }

    document.getElementById("prediction").textContent = result;
}
