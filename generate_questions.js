const fs = require('fs');
const path = require('path');

// Seedable random number generator to ensure reproducibility if needed
let seed = 42;
function random() {
    let x = Math.sin(seed++) * 10000;
    return x - Math.floor(x);
}

function randomChoice(arr) {
    return arr[Math.floor(random() * arr.length)];
}

function randomRange(min, max, step = 1) {
    const choices = [];
    for (let val = min; val <= max; val += step) {
        choices.push(Number(val.toFixed(4)));
    }
    return randomChoice(choices);
}

// Stories categories and variables
const binomialStories = [
    {
        category: "Factory Defects",
        item: "bulb",
        itemPlural: "bulbs",
        defectWord: "defective",
        defectProbRange: [0.02, 0.08, 0.01],
        nRange: [10, 25],
        text: "A factory manufactures {itemPlural}. The probability that a {item} is {defectWord} is {p}. If a random sample of {n} {itemPlural} is selected, find the probability that {query}."
    },
    {
        category: "Network Packet Transmission",
        item: "data packet",
        itemPlural: "data packets",
        defectWord: "lost or corrupted",
        defectProbRange: [0.01, 0.06, 0.01],
        nRange: [8, 20],
        text: "In a cloud data center, the probability of a {item} being {defectWord} during transmission is {p}. If {n} {itemPlural} are transmitted, find the probability that {query}."
    },
    {
        category: "Medical Testing",
        item: "patient",
        itemPlural: "patients",
        defectWord: "experiencing side effects",
        defectProbRange: [0.05, 0.15, 0.01],
        nRange: [8, 15],
        text: "A pharmaceutical drug has a success rate where the probability of a {item} {defectWord} is {p}. In a random trial of {n} {itemPlural}, find the probability that {query}."
    },
    {
        category: "Online Orders",
        item: "customer transaction",
        itemPlural: "customer transactions",
        defectWord: "returned for refund",
        defectProbRange: [0.04, 0.12, 0.01],
        nRange: [12, 30],
        text: "An e-commerce platform observes that the probability of a {item} being {defectWord} is {p}. For a batch of {n} transactions, find the probability that {query}."
    },
    {
        category: "IoT Sensors",
        item: "sensor transmission",
        itemPlural: "sensor transmissions",
        defectWord: "failing to connect",
        defectProbRange: [0.02, 0.08, 0.01],
        nRange: [10, 25],
        text: "An IoT weather monitoring device sends data packets periodically. The probability of a {item} {defectWord} is {p}. Out of {n} transmissions, find the probability that {query}."
    },
    {
        category: "Coin Toss",
        item: "toss",
        itemPlural: "tosses",
        defectWord: "landing heads",
        defectProbRange: [0.5, 0.5, 0.1], // Fair coin
        nRange: [5, 12],
        text: "A coin is tossed {n} times. The probability of a {item} {defectWord} is {p}. Find the probability that the number of heads is {query}."
    }
];

const poissonStories = [
    {
        category: "Cloud Server Requests",
        eventWord: "server requests",
        rateRange: [1.5, 6.5, 0.5],
        timeUnit: "minute",
        text: "A high-performance cloud server receives an average of {lambda} {eventWord} per {timeUnit}. Find the probability that in any given {timeUnit}, the number of requests is {query}."
    },
    {
        category: "Traffic Accidents",
        eventWord: "minor accidents",
        rateRange: [0.5, 2.5, 0.5],
        timeUnit: "day",
        text: "A busy traffic intersection reports an average of {lambda} {eventWord} per {timeUnit}. Find the probability that on a randomly selected {timeUnit}, the number of accidents is {query}."
    },
    {
        category: "Rainfall",
        eventWord: "severe thunderstorms",
        rateRange: [1.0, 4.0, 0.5],
        timeUnit: "month",
        text: "A tropical region experiences an average of {lambda} {eventWord} per {timeUnit} during the monsoon season. Find the probability that in a given {timeUnit}, the number of storms is {query}."
    },
    {
        category: "Network Packet Transmission",
        eventWord: "transmission dropouts",
        rateRange: [0.8, 3.2, 0.2],
        timeUnit: "hour",
        text: "A fiber optic communication line experiences an average of {lambda} network {eventWord} per {timeUnit}. Find the probability that during a specific {timeUnit}, the number of dropouts is {query}."
    },
    {
        category: "Online Orders",
        eventWord: "high-value purchase orders",
        rateRange: [2.0, 7.5, 0.5],
        timeUnit: "hour",
        text: "An online luxury store receives an average of {lambda} {eventWord} per {timeUnit}. Find the probability that in a randomly chosen {timeUnit}, the number of orders is {query}."
    },
    {
        category: "IoT Sensors",
        eventWord: "anomaly alerts",
        rateRange: [0.5, 3.0, 0.25],
        timeUnit: "day",
        text: "An industrial IoT network monitoring sensor reports an average of {lambda} {eventWord} per {timeUnit}. Find the probability that in any given {timeUnit}, the number of alerts is {query}."
    }
];

const geometricStories = [
    {
        category: "Dice",
        successWord: "rolling a six",
        probRange: [0.1667, 0.1667, 0.0001],
        text: "A standard six-sided die is rolled repeatedly until success. The probability of {successWord} on any single roll is {p}. Find the probability that the first success occurs on {query}."
    },
    {
        category: "IoT Sensors",
        successWord: "successfully establishing a connection",
        probRange: [0.2, 0.6, 0.05],
        text: "An IoT temperature sensor attempts to connect to a smart gateway. The probability of {successWord} on any individual attempt is {p}. Find the probability that the sensor connects successfully on {query}."
    },
    {
        category: "Network Packet Transmission",
        successWord: "successfully transmitting a packet",
        probRange: [0.6, 0.9, 0.05],
        text: "A wireless packet radio network node retries packet transmissions. The probability of {successWord} on any attempt is {p}. Find the probability that the first successful transmission occurs on {query}."
    },
    {
        category: "Machine Failure",
        successWord: "finding a critical failure",
        probRange: [0.05, 0.25, 0.05],
        text: "A quality inspector tests mechanical switches one by one. The probability of {successWord} (detecting a defective switch) on any single test is {p}. Find the probability that the first defective switch is detected on {query}."
    },
    {
        category: "Medical Testing",
        successWord: "finding a patient with a rare antibodies",
        probRange: [0.08, 0.35, 0.01],
        text: "A medical research laboratory screens blood samples for a specific rare antibody. The probability of {successWord} in any random sample is {p}. Find the probability that the first sample containing the antibody is the {query}."
    },
    {
        category: "Online Orders",
        successWord: "receiving a customer referral code",
        probRange: [0.1, 0.4, 0.05],
        text: "An online retailer checks customer checkouts. The probability of {successWord} is {p} for each order. Find the probability that the first checkout with a referral code is the {query}."
    }
];

// Helper to translate expression string to natural text query
function getQueryText(expr, val, distType) {
    if (distType === "Geometric") {
        switch (expr) {
            case "P(X=x)": return `the ${val}th trial`;
            case "P(X<=x)": return `within the first ${val} trials (at most ${val} trials)`;
            case "P(X>=x)": return `takes at least ${val} trials`;
            case "P(X<x)": return `takes fewer than ${val} trials`;
            case "P(X>x)": return `takes more than ${val} trials`;
        }
    } else {
        // Binomial / Poisson
        switch (expr) {
            case "P(X=x)": return `exactly ${val}`;
            case "P(X<=x)": return `at most ${val}`;
            case "P(X>=x)": return `at least ${val}`;
            case "P(X<x)": return `less than ${val}`;
            case "P(X>x)": return `more than ${val}`;
        }
    }
}

const questions = [];

// Generate Binomial Questions (100)
for (let i = 1; i <= 100; i++) {
    const story = randomChoice(binomialStories);
    const n = Math.floor(randomRange(story.nRange[0], story.nRange[1]));
    const p = randomRange(story.defectProbRange[0], story.defectProbRange[1], story.defectProbRange[2]);
    const x = Math.floor(randomRange(1, Math.min(n - 1, 8))); // keep x reasonable
    const expr = randomChoice(["P(X=x)", "P(X<=x)", "P(X>=x)", "P(X<x)", "P(X>x)"]);
    const qtext = getQueryText(expr, x, "Binomial");

    let text = story.text
        .replace("{itemPlural}", story.itemPlural)
        .replace("{item}", story.item)
        .replace("{defectWord}", story.defectWord)
        .replace("{p}", p)
        .replace("{n}", n)
        .replace("{query}", qtext);

    questions.push({
        id: `B${i}`,
        distribution: "Binomial",
        text: text,
        parameters: { n: n, p: p, x: x },
        expression: expr,
        difficulty: x > 4 ? "Medium" : "Easy",
        category: story.category
    });
}

// Generate Poisson Questions (80)
for (let i = 1; i <= 80; i++) {
    const story = randomChoice(poissonStories);
    const lambda = randomRange(story.rateRange[0], story.rateRange[1], story.rateRange[2]);
    const x = Math.floor(randomRange(0, Math.floor(lambda) + 3));
    const expr = randomChoice(["P(X=x)", "P(X<=x)", "P(X>=x)", "P(X<x)", "P(X>x)"]);
    const qtext = getQueryText(expr, x, "Poisson");

    let text = story.text
        .replace("{lambda}", lambda)
        .replace("{eventWord}", story.eventWord)
        .replace("{timeUnit}", story.timeUnit)
        .replace("{query}", qtext);

    questions.push({
        id: `P${i}`,
        distribution: "Poisson",
        text: text,
        parameters: { lambda: lambda, x: x },
        expression: expr,
        difficulty: lambda > 4 ? "Medium" : "Easy",
        category: story.category
    });
}

// Generate Geometric Questions (80)
for (let i = 1; i <= 80; i++) {
    const story = randomChoice(geometricStories);
    const p = randomRange(story.probRange[0], story.probRange[1], story.probRange[2]);
    const x = Math.floor(randomRange(1, 6));
    const expr = randomChoice(["P(X=x)", "P(X<=x)", "P(X>=x)", "P(X<x)", "P(X>x)"]);
    const qtext = getQueryText(expr, x, "Geometric");

    let text = story.text
        .replace("{successWord}", story.successWord)
        .replace("{p}", p)
        .replace("{query}", qtext);

    questions.push({
        id: `G${i}`,
        distribution: "Geometric",
        text: text,
        parameters: { p: p, x: x },
        expression: expr,
        difficulty: x > 3 ? "Medium" : "Easy",
        category: story.category
    });
}

const outPath = path.join(__dirname, 'questions.json');
fs.writeFileSync(outPath, JSON.stringify(questions, null, 2), 'utf-8');
console.log(`Generated ${questions.length} questions successfully inside ${outPath}`);
