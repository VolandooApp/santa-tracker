import { FluxionDBClient, type InsertMessageRequest } from "@volandoo/fluxiondb-client";
import santa from "./santa-data.json" with { type: "json" };

const FLUXIONDB_URL = process.env.FLUXIONDB_URL;
const FLUXIONDB_API_KEY = process.env.FLUXIONDB_API_KEY;

if (!FLUXIONDB_URL || !FLUXIONDB_API_KEY) {
    console.error("FLUXIONDB_URL and FLUXIONDB_API_KEY must be set");
    process.exit(1);
}

type PilotStatus = "flying" | "landed";

type CacheLocation = {
    sid: string;
    timestamp: number;
    status: PilotStatus;
    lon: number;
    lat: number;
    alt: number;
    qne: number;
    gnd: number;
    spd: number;
    hdg: number;
    bat: number;
    var: number;
    profile: {
        user: string;
        name: string;
        id: string;
    };
    wing: {
        brand: string;
        color: string;
        model: string;
        type: string;
    };
    is_public: boolean;
    is_private: boolean;
};

const profile = {
    name: "Santa Claus",
    user: "santa",
    id: "santa",
};

const wing = {
    brand: "Santa's",
    model: "Sleigh",
    color: "#c41e3a",
    type: "sleigh",
};

function numberToHex(num: number, count: number): string {
    if (count == null) {
        return num.toString(16).padStart(2, "0").toUpperCase();
    }
    let bytes: number[] = [];
    for (let i = 0; i < count; i++) {
        bytes.push((num >> (8 * (count - 1 - i))) & 0xff);
    }
    return bytes.map((byte) => byte.toString(16).padStart(2, "0").toUpperCase()).join("");
}

const toType = (t: string): string => {
    if (t === "flying") return "f";
    if (t === "landed") return "l";
    return "unknown";
};

export const toLocationString = (loc: { lon: number; lat: number; alt: number; status: string; }) => {
    const lon = numberToHex(loc.lon * 10000000, 4);
    const lat = numberToHex(loc.lat * 10000000, 4);
    const alt = `${Math.round(loc.alt)}`.padStart(4, "0");
    return `${lat}${lon}${alt}${toType(loc.status)}`;
};
const interpolateLocations = (
    data: {
        arr: number;
        dep: number;
        lat: number;
        lon: number;
    }[]
): {
    seconds: number;
    status: PilotStatus;
    lat: number;
    lon: number;
}[] => {
    const results: {
        seconds: number;
        status: PilotStatus;
        lat: number;
        lon: number;
    }[] = [];

    const currentYear = new Date().getUTCFullYear();
    for (let i = 0; i < data.length - 1; i++) {
        const start = data[i];
        const end = data[i + 1];
        if (!end || !start) continue;

        // Calculate the total time difference in milliseconds
        const timeDiff = end.arr - start.dep;

        // Calculate the total seconds difference
        const secondsDiff = timeDiff / 1000;

        // Iterate for each second interval
        for (let second = 1; second <= secondsDiff; second++) {
            const fraction = second / secondsDiff;

            // Interpolate latitude and longitude
            const interpolatedLat = start.lat + fraction * (end.lat - start.lat);
            const interpolatedLon = start.lon + fraction * (end.lon - start.lon);
            const interpolatedTimestamp = start.dep + second * 1000;

            const date = new Date(interpolatedTimestamp);
            date.setUTCFullYear(currentYear);
            results.push({
                seconds: date.valueOf() / 1000,
                status: second === secondsDiff ? "landed" : "flying",
                lat: interpolatedLat,
                lon: interpolatedLon,
            });
        }
    }

    return results;
};

const results = interpolateLocations(santa);

const sessionLocations = results.map((each) => {
    const data: CacheLocation = {
        sid: "santa",
        timestamp: each.seconds,
        status: each.status,
        lat: each.lat,
        lon: each.lon,
        profile,
        wing,
        is_public: true,
        is_private: false,
        alt: 3000,
        qne: 0,
        gnd: 0,
        spd: 0,
        hdg: 0,
        var: 0,
        bat: 100,
    };
    const toInsert: InsertMessageRequest = {
        doc: data.sid,
        col: "sessions",
        ts: data.timestamp,
        data: JSON.stringify(data),
    };
    return toInsert;
});

const trackLocations = sessionLocations.map((each) => {
    const data = JSON.parse(each.data) as CacheLocation;
    const toInsert: InsertMessageRequest = {
        doc: "santa",
        col: "locations",
        ts: data.timestamp,
        data: toLocationString(data),
    };
    return toInsert;
});

const client = new FluxionDBClient({
    url: FLUXIONDB_URL,
    apiKey: FLUXIONDB_API_KEY,
});

// clear old data
await client.deleteDocument({
    doc: "santa",
    col: "sessions",
});
await client.deleteDocument({
    doc: "santa",
    col: "locations",
});

console.log("inserting", sessionLocations.length);
await client.insertMultipleRecords(sessionLocations);

console.log("inserting", trackLocations.length);
await client.insertMultipleRecords(trackLocations);

console.log("done");
process.exit(0);
